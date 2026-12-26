import { matchAxFrame, parseAxFramesResult, parseScreenHelp, type ScreenHelpIntent } from '@shared/axFrames'
import { HelperError } from '@shared/helperProtocol'
import type { QuietReason } from '@shared/quiet'
import { describeQuiet } from '@shared/quiet'
import { EXCLUDED_BUNDLE_IDS, EXCLUDED_WIN_PROCESSES, MIN_SCREEN_CHARS, userExcluded } from '@shared/screenRead'
import type { ChatReply } from '@shared/types'
import { buildScreenExplainPrompt } from '../../prompts/screenHelp'
import { helperHas, helperReady, helperRequest } from '../native/helper'
import { hideGuidePointer, showGuidePointer } from '../pointer'
import { generate } from './ai'
import { readAxText, ScreenRefused } from './screenContext'

export { parseScreenHelp, hideGuidePointer }

export interface ScreenHelpOptions {
  userName?: string
  aboutMe?: string
  excludedApps?: readonly string[]
  screenReading: boolean
  quiet?: QuietReason | null
  quietLabel?: string | null
  signal?: AbortSignal
}

function reply(text: string): ChatReply {
  return { reply: text, actions: [], changed: false }
}

function gate(options: ScreenHelpOptions): ChatReply | null {
  if (!options.screenReading) {
    return reply(
      'Read the screen is off. Open Settings → Capture and turn on Read the screen. Then I can tell you what’s on the window.'
    )
  }
  if (options.quiet) {
    return reply(options.quietLabel ?? describeQuiet(options.quiet))
  }
  if (!helperReady()) {
    return reply('Screen help needs the helper so it can see on-screen controls.')
  }
  return null
}

async function pointAt(query: string, options: ScreenHelpOptions): Promise<ChatReply> {
  if (!helperHas('ax')) {
    return reply('This helper build cannot list on-screen controls. Rebuild it with ./dev npm run helper.')
  }
  try {
    const raw = await helperRequest('ax.frames', {
      excludeBundleIds: [...EXCLUDED_BUNDLE_IDS, ...EXCLUDED_WIN_PROCESSES, ...(options.excludedApps ?? []).filter((entry) => entry.includes('.'))],
      maxFrames: 200
    })
    const result = parseAxFramesResult(raw)
    if (!result) return reply('The window did not return any controls.')
    if (result.excluded) throw new ScreenRefused(result.app ?? 'this app')
    if (userExcluded(options.excludedApps ?? [], { name: result.app, bundleId: result.bundleId })) {
      throw new ScreenRefused(result.app ?? 'this app')
    }
    if (result.quiet) {
      return reply('Quiet while an app is full screen')
    }
    if (!result.axTrusted && result.frames.length === 0) {
      return reply('Accessibility is off, so I cannot see on-screen controls.')
    }
    const hit = matchAxFrame(query, result.frames)
    if (!hit) {
      hideGuidePointer()
      const app = result.app ? ` in ${result.app}` : ''
      return reply(`I can’t see “${query}” on this window${app}.`)
    }
    showGuidePointer(hit.label, hit.frame, 'arrow')
    return reply(`“${hit.label}” is here. I only pointed — click it yourself.`)
  } catch (err) {
    if (err instanceof ScreenRefused) return reply(err.message)
    if (err instanceof HelperError) return reply(err.message)
    throw err
  }
}

async function explainWindow(options: ScreenHelpOptions): Promise<ChatReply> {
  try {
    const reading = await readAxText(options.excludedApps ?? [])
    if (reading.text.length < MIN_SCREEN_CHARS) {
      return reply('This window is not exposing enough text to explain.')
    }
    const { system, user } = buildScreenExplainPrompt({
      userName: options.userName?.trim() || 'the user',
      windowTitle: reading.windowTitle || 'unknown',
      screenText: reading.text,
      ...(options.aboutMe ? { aboutMe: options.aboutMe } : {})
    })
    try {
      const { content } = await generate({
        purpose: 'screen',
        system,
        user,
        maxTokens: 220,
        ...(options.signal ? { signal: options.signal } : {})
      })
      const text = content.trim()
      if (text) return reply(text)
    } catch (err) {
      console.warn('[screen-help] model failed; quoting the window:', (err as Error).message)
    }
    return reply(reading.text.slice(0, 500))
  } catch (err) {
    if (err instanceof ScreenRefused) return reply(err.message)
    if (err instanceof HelperError) return reply(err.message)
    throw err
  }
}

export async function runScreenHelp(intent: ScreenHelpIntent, options: ScreenHelpOptions): Promise<ChatReply> {
  const blocked = gate(options)
  if (blocked) return blocked
  if (intent.kind === 'point') return pointAt(intent.query, options)
  return explainWindow(options)
}
