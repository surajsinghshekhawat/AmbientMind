import { parseCapture, resolveWhen } from '@shared/capture'
import { matchInstalledApp, resolveAppName } from '@shared/desktopCommands'
import { describeRule } from '@shared/recurrence'
import { matchTasks } from '@shared/session'
import { stripSpokenFillers } from '@shared/spokenFillers'
import type { ChatReply, ChatTurn } from '@shared/types'
import { helperHas, helperRequest } from '../native/helper'
import { os } from '../platform'
import { generate } from './ai'
import { perform } from './chat'
import { loadConfig } from './config'
import { runDrive } from './drive'
import { packForQuery } from './memoryStore'
import { addRule } from './ruleStore'
import { listInstalledApps } from './installedApps'
import { openApp } from './openApp'
import { showSettingsWindow } from '../settings'
import { getTask, listActive } from './taskStore'
import { lastVoiceTaskId } from './voiceMemory'
import { isGoogleConnected } from './googleAuth'
import { fetchMessage, listRecentMessageIds } from './integrations/gmail'
import { planVoice, type VoicePlan } from './voicePlan'

export type { VoicePlan }

export interface SpokenResult extends ChatReply {
  screen?: boolean
  dismiss?: boolean
}

function asReply(text: string, extra: Partial<SpokenResult> = {}): SpokenResult {
  return { reply: text, actions: extra.actions ?? [], changed: extra.changed ?? false, ...extra }
}

function resolveApp(name: string): string | null {
  return resolveAppName(name, os) ?? matchInstalledApp(name, listInstalledApps())
}

async function focusApp(name: string): Promise<string | null> {
  const target = resolveApp(name)
  if (!target) return null
  await openApp(target)
  return target
}

async function hotkey(key: string, mods: string[]): Promise<boolean> {
  if (!helperHas('drive')) return false
  await helperRequest('ui.hotkey', { key, mods })
  return true
}

async function runMail(): Promise<SpokenResult> {
  if (!isGoogleConnected()) {
    return asReply('Gmail is not connected. Open Settings and connect Google, then ask me again.')
  }
  try {
    const ids = await listRecentMessageIds('in:inbox', 1)
    const latest = ids[0]
    if (!latest) return asReply('Your inbox looks empty.')
    const { message } = await fetchMessage(latest.id)
    const body = message.body.replace(/\s+/g, ' ').trim().slice(0, 1500)
    const fallback = `Latest mail from ${message.sender || 'someone'}: ${message.subject || 'no subject'}.`
    try {
      const explained = await generate({
        purpose: 'chat',
        system:
          'You explain one email in two short sentences. Say who it is from, what they want, and any date or ask. Do not invent details. The mail stays on this computer.',
        user: `From: ${message.sender}\nSubject: ${message.subject}\n\n${body}`,
        maxTokens: 180
      })
      return asReply(explained.content.trim() || fallback)
    } catch {
      return asReply(body ? `${fallback} ${body.slice(0, 240)}` : fallback)
    }
  } catch (err) {
    return asReply((err as Error).message || 'I could not read Gmail just now.')
  }
}

async function executePlan(plan: VoicePlan, message: string, now: Date): Promise<SpokenResult> {
  switch (plan.action) {
    case 'reply':
      return asReply(plan.reply)
    case 'add': {
      const spoken = stripSpokenFillers(message) || message
      const standing = parseCapture(spoken, now).recurrence ?? parseCapture(message, now).recurrence
      if (standing) {
        const rule = addRule({
          title: standing.title,
          weekdays: standing.weekdays,
          time: standing.time,
          priority: 'medium',
          leadMinutes: 0,
          enabled: true,
          source: 'explicit'
        })
        return asReply(`Recurring: ${rule.title}. ${describeRule(rule)}.`, { changed: true })
      }
      const capture = parseCapture(`${plan.target ?? ''} ${plan.when ?? ''}`.trim() || message, now)
      if (!capture.title.trim()) return asReply('I needed a name for that task.')
      const result = await perform({
        kind: 'add',
        title: capture.title,
        deadline: capture.deadline ?? (plan.when ? resolveWhen(plan.when, now) : null),
        priority: capture.priority ?? 'medium'
      })
      if (result.pending) return asReply(result.said, { pending: [result.pending] })
      return asReply(result.said || plan.reply, {
        actions: result.changed ? [result.said] : [],
        changed: result.changed
      })
    }
    case 'delete':
    case 'done':
    case 'snooze': {
      const query = plan.target ?? ''
      let task = query ? null : lastVoiceTaskId() ? getTask(lastVoiceTaskId()!) : null
      if (!task) {
        const match = matchTasks(query, listActive())
        if (match.kind === 'none') return asReply(query ? `I couldn't find “${query}”.` : "I couldn't find that task.")
        if (match.kind === 'many') {
          const names = match.tasks.map((item) => item.title)
          return asReply(`Which one: ${names.map((name) => `“${name}”`).join(' or ')}?`, {
            choose: match.tasks.map((item) => ({ id: item.id, title: item.title, deadline: item.deadline }))
          })
        }
        task = match.task
      }
      if (plan.action === 'snooze') {
        const until = plan.when ? resolveWhen(plan.when, now) : null
        if (!until) return asReply('I need a time to hide that until.')
        const result = await perform({ kind: 'snooze', task, until })
        return asReply(result.said, { actions: result.changed ? [result.said] : [], changed: result.changed })
      }
      const result = await perform({ kind: plan.action, task })
      return asReply(result.said, { actions: result.changed ? [result.said] : [], changed: result.changed })
    }
    case 'open_app': {
      if (!plan.target) return asReply('Which app should I open?')
      return runDrive({ kind: 'open-app', name: plan.target })
    }
    case 'new_window': {
      if (!plan.target) return asReply('Which app should get the new window?')
      const target = await focusApp(plan.target)
      if (!target) return asReply(`I can't find an app called ${plan.target}.`)
      const mods = os === 'win' ? ['ctrl'] : ['cmd']
      if (!(await hotkey('n', mods))) return asReply(`Opened ${plan.target}, but I could not send the new-window shortcut.`)
      return asReply(`Opened a new window in ${plan.target}.`, { changed: true })
    }
    case 'minimize': {
      if (!plan.target) return asReply('Which app should I minimize?')
      const target = await focusApp(plan.target)
      if (!target) return asReply(`I can't find an app called ${plan.target}.`)
      if (os === 'mac') {
        if (!(await hotkey('m', ['cmd']))) return asReply(`I could not minimize ${plan.target}.`)
      } else if (!(await hotkey('down', ['win']))) {
        return asReply(`I could not minimize ${plan.target}.`)
      }
      return asReply(`Minimized ${plan.target}.`, { changed: true })
    }
    case 'close_app': {
      const name = (plan.target ?? '').toLowerCase()
      if (!name || /ambient\s*mind|yourself|you|this app|the assistant/.test(name)) {
        return asReply(plan.reply || 'Closed.', { dismiss: true })
      }
      const target = await focusApp(plan.target!)
      if (!target) return asReply(`I can't find an app called ${plan.target}.`)
      const mods = os === 'win' ? ['ctrl'] : ['cmd']
      if (!(await hotkey('w', mods))) return asReply(`I could not close ${plan.target}.`)
      return asReply(`Closed ${plan.target}.`, { changed: true })
    }
    case 'new_tab':
      return runDrive({ kind: 'new-tab' })
    case 'scroll': {
      const up = /\bup\b/i.test(plan.target ?? message)
      return runDrive({ kind: 'drive-scroll', dy: up ? -3 : 3 })
    }
    case 'click': {
      if (!plan.target) return asReply('What should I click?')
      return runDrive({ kind: 'drive-press', query: plan.target })
    }
    case 'screen': {
      if (!loadConfig().screenReading) {
        return asReply('Read the screen is off. Open Settings → Capture and turn on Read the screen.')
      }
      return asReply(plan.reply, { screen: true })
    }
    case 'mail':
      return runMail()
    case 'settings':
      showSettingsWindow()
      return asReply('Opened settings.')
    case 'search': {
      if (!plan.target) return asReply('What should I search for?')
      return runDrive({ kind: 'web-search', query: plan.target, engine: 'duckduckgo' })
    }
    case 'stop':
      return runDrive({ kind: 'stop' })
  }
}

/** Spoken and wake lines: the model decides, then code carries that decision out. */
export async function understandSpoken(
  message: string,
  options: { userName?: string; history?: ChatTurn[]; now?: Date } = {}
): Promise<SpokenResult> {
  const now = options.now ?? new Date()
  const plan = await planVoice({
    message,
    history: options.history ?? [],
    userName: options.userName ?? 'the user',
    tasks: listActive(),
    now,
    aboutMe: packForQuery(message, loadConfig().aboutMe)
  })
  return executePlan(plan, message, now)
}
