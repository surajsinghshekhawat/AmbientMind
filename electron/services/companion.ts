import { homedir } from 'node:os'
import { join } from 'node:path'
import { shell } from 'electron'
import { matchAxFrame, parseAxFramesResult } from '@shared/axFrames'
import { isActingCommand, type CommandLine } from '@shared/commandLine'
import { dryRunOnly, guideBlocks, type CompanionMode } from '@shared/companionMode'
import { matchInstalledApp, resolveAppName } from '@shared/desktopCommands'
import { matchInstant, NOTCH_PX, type InstantIntent } from '@shared/instant'
import { parseOpenInside } from '@shared/openInside'
import { describeCommand, instantToCommands } from '@shared/instantLines'
import { EXCLUDED_BUNDLE_IDS, EXCLUDED_WIN_PROCESSES } from '@shared/screenRead'
import type { ChatReply } from '@shared/types'
import { helperHas, helperReady, helperRequest } from '../native/helper'
import { os } from '../platform'
import { hideGuidePointer, showGuidePointer } from '../pointer'
import { loadConfig } from './config'
import { planCommandLines } from './commandPlan'
import { listInstalledApps } from './installedApps'
import { openApp } from './openApp'

const FOLDERS: Record<string, string> = {
  downloads: 'Downloads',
  documents: 'Documents',
  desktop: 'Desktop',
  pictures: 'Pictures',
  music: 'Music',
  movies: 'Movies'
}

let lastScroll: { at: number; dx: number; dy: number } | null = null

function reply(text: string, extra: Partial<ChatReply> = {}): ChatReply {
  return { reply: text, actions: extra.actions ?? [], changed: extra.changed ?? false, ...extra }
}

async function focusedApp(): Promise<string | null> {
  if (!helperReady()) return null
  try {
    const focused = await helperRequest('context.focused', {
      excludeBundleIds: [...EXCLUDED_BUNDLE_IDS, ...EXCLUDED_WIN_PROCESSES],
      maxChars: 0
    })
    return focused.app
  } catch {
    return null
  }
}

async function windowLabels(): Promise<{ app: string | null; labels: string[] }> {
  if (!helperReady() || !helperHas('ax') || !loadConfig().screenReading) return { app: await focusedApp(), labels: [] }
  try {
    const raw = await helperRequest('ax.frames', {
      excludeBundleIds: [...EXCLUDED_BUNDLE_IDS, ...EXCLUDED_WIN_PROCESSES],
      maxFrames: 80
    })
    const seen = parseAxFramesResult(raw)
    return { app: seen?.app ?? null, labels: seen?.frames.map((frame) => frame.label).filter(Boolean) ?? [] }
  } catch {
    return { app: await focusedApp(), labels: [] }
  }
}

async function pointAt(query: string): Promise<string> {
  if (!loadConfig().screenReading) return `Guide would point at “${query}”. Turn on Read the screen to show the arrow.`
  if (!helperReady() || !helperHas('ax')) return `Guide would point at “${query}”.`
  const raw = await helperRequest('ax.frames', {
    excludeBundleIds: [...EXCLUDED_BUNDLE_IDS, ...EXCLUDED_WIN_PROCESSES],
    maxFrames: 200
  })
  const seen = parseAxFramesResult(raw)
  const hit = seen ? matchAxFrame(query, seen.frames) : null
  if (!hit) {
    hideGuidePointer()
    return `I can’t see “${query}” on this window.`
  }
  showGuidePointer(hit.label, hit.frame)
  return `“${hit.label}” is here. I only pointed.`
}

async function openInApp(app: string, url: string): Promise<string> {
  const target = resolveAppName(app, os) ?? matchInstalledApp(app, listInstalledApps()) ?? app
  if (os === 'mac') {
    const { execFile } = await import('node:child_process')
    const { promisify } = await import('node:util')
    await promisify(execFile)('/usr/bin/open', ['-a', target, url])
    return `Opened ${url} in ${app}.`
  }
  await openApp(target)
  await shell.openExternal(url)
  return `Opened ${url} in ${app}.`
}

async function openTarget(name: string): Promise<string> {
  if (/^https?:\/\//i.test(name)) {
    await shell.openExternal(name)
    return `Opened ${new URL(name).hostname}.`
  }
  const folder = FOLDERS[name.trim().toLowerCase()]
  if (folder) {
    const error = await shell.openPath(join(homedir(), folder))
    if (error) throw new Error(error)
    return `Opened ${folder}.`
  }
  const target = resolveAppName(name, os) ?? matchInstalledApp(name, listInstalledApps()) ?? name
  await openApp(target)
  return `Opened ${name}.`
}

function hotkeyParts(keys: string[]): { key: string; mods: string[] } | null {
  if (!keys.length) return null
  const key = keys[keys.length - 1]!
  return { key, mods: keys.slice(0, -1) }
}

async function act(command: CommandLine, mode: CompanionMode): Promise<string> {
  if (command.verb === 'say' || command.verb === 'done') return command.text
  if (command.verb === 'point') return pointAt(command.query)

  if (command.verb === 'open') return openTarget(command.target)

  if (!helperHas('drive')) return 'This helper build cannot act on the window. Rebuild it with ./dev npm run helper.'

  if (command.verb === 'scroll') {
    const notches = Math.max(1, Math.round(Math.abs(command.dy) / NOTCH_PX) || 1)
    await helperRequest('ui.scroll', { dy: command.dy < 0 ? -notches : notches })
    lastScroll = { at: Date.now(), dx: 0, dy: command.dy }
    return command.dy < 0 ? 'Scrolled up.' : 'Scrolled down.'
  }

  if (command.verb === 'type') {
    await helperRequest('ui.typeText', { text: command.text })
    return `Typed “${command.text}”.`
  }

  if (command.verb === 'press') {
    const parts = hotkeyParts(command.keys)
    if (!parts) return 'I need a key to press.'
    await helperRequest('ui.hotkey', parts)
    return `Pressed ${command.keys.join('+')}.`
  }

  if (command.verb === 'click') {
    if (mode === 'drive' && command.x != null && command.y != null) {
      await helperRequest('ui.move', { x: Math.round(command.x), y: Math.round(command.y) })
    }
    await helperRequest('ui.click', {
      ...(command.x != null ? { x: command.x } : {}),
      ...(command.y != null ? { y: command.y } : {}),
      button: command.button,
      count: command.count
    })
    return command.count > 1 ? 'Double-clicked.' : command.button === 'right' ? 'Right-clicked.' : 'Clicked.'
  }

  return 'I cannot run that command.'
}

export async function runCommandLines(commands: CommandLine[], mode = loadConfig().companionMode): Promise<ChatReply> {
  if (!commands.length) return reply('I had nothing to run.')
  const said: string[] = []
  for (const command of commands.slice(0, 8)) {
    if (command.verb === 'say' || command.verb === 'done') {
      said.push(command.text)
      continue
    }
    if (guideBlocks(mode) && isActingCommand(command)) {
      if (command.verb === 'open') {
        said.push(`Guide does not open ${command.target}.`)
        continue
      }
      said.push('Guide points and never clicks.')
      continue
    }
    if (command.verb === 'point') {
      said.push(await pointAt(command.query))
      continue
    }
    if (dryRunOnly(mode) && isActingCommand(command)) {
      said.push(`Dry-run: would ${describeCommand(command)}.`)
      continue
    }
    try {
      said.push(await act(command, mode))
    } catch (err) {
      said.push((err as Error).message)
      break
    }
  }
  const text = said.filter(Boolean).join(' ')
  const acted = !guideBlocks(mode) && !dryRunOnly(mode)
  return reply(text, { changed: acted, actions: acted ? said : [] })
}

export async function runInstant(intent: InstantIntent, mode = loadConfig().companionMode): Promise<ChatReply> {
  return runCommandLines(instantToCommands(intent), mode)
}

/** Grammar first. A miss returns null so the planner or the task path can decide. */
export async function tryInstant(text: string): Promise<ChatReply | null> {
  const app = await focusedApp()
  const hit = matchInstant(text, {
    platform: os === 'win' ? 'win' : 'mac',
    app,
    lastScroll,
    now: Date.now()
  })
  if (!hit) return null
  return runInstant(hit)
}

export async function tryOpenInside(text: string): Promise<ChatReply | null> {
  const parsed = parseOpenInside(text)
  if (!parsed) return null
  const mode = loadConfig().companionMode
  if (guideBlocks(mode)) return reply(`Guide does not open ${parsed.site}.`)
  if (dryRunOnly(mode)) return reply(`Dry-run: would open ${parsed.site} in ${parsed.app}.`)
  try {
    return reply(await openInApp(parsed.app, parsed.url), { changed: true })
  } catch (err) {
    return reply((err as Error).message)
  }
}

export async function tryDesktopPlanner(text: string): Promise<ChatReply | null> {
  const seen = await windowLabels()
  const lines = await planCommandLines({
    utterance: text,
    mode: loadConfig().companionMode,
    app: seen.app,
    labels: seen.labels
  })
  if (!lines) return null
  return runCommandLines(lines)
}
