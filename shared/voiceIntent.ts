import { parseOpenRequest } from './actions'
import { parseScreenHelp } from './axFrames'
import { parseHelpQuery } from './session'

/**
 * Decides whether a spoken (or typed) utterance means "look at my screen"
 * rather than "create a task from these words".
 *
 * Kept as a pure function so the same rules apply to voice and to typed
 * shortcuts, and so the rules can be unit-tested without Electron.
 *
 * The screen has to be named, and named as the thing being read: "fix the
 * screen door" or "finish this task" must stay ordinary tasks, because a false
 * capture takes a screenshot the user never asked for.
 */
const SCREEN = String.raw`(?:(?:my|the|this)\s+)?screen`

// "the screen" must end the phrase, so "screen door" and "screen time" don't count.
const END = String.raw`(?=\s*$|\s*[,.!?;:]|\s+(?:to|into|as|for|then|please|now)\b)`

/** A verb that acts on the screen itself: "capture my screen", "read the screen". */
const DIRECT = new RegExp(
  String.raw`\b(?:capture|read|see|scan|grab|check|look\s+at|turn|use)\s+${SCREEN}\b(?:${END}|\s+and\b)`,
  'i'
)

/** Something "on" or "from" the screen, which then needs an action word. */
const FROM_SCREEN = new RegExp(String.raw`\b(?:on|from|off|of)\s+${SCREEN}\b${END}`, 'i')
const ACTION = /\b(?:add|make|create|capture|file|save|grab|take|turn|put|what'?s|what\s+is)\b/i

export function isScreenCaptureIntent(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed) return false
  if (DIRECT.test(trimmed)) return true
  return FROM_SCREEN.test(trimmed) && ACTION.test(trimmed)
}

export type VoiceCommand =
  | { type: 'done'; query: string }
  | { type: 'snooze'; query: string; when: string }
  | { type: 'open-brief' }
  | { type: 'undo' }
  | { type: 'briefing' }

export type VoiceRoute =
  | { kind: 'add' }
  | { kind: 'session'; intent: 'start' | 'resume' | 'kit'; target: string }
  | { kind: 'screen-help' }
  | { kind: 'screen-capture' }
  | { kind: 'open'; open: { kind: 'open_url'; url: string } | { kind: 'open_path'; path: string } }
  | { kind: 'command'; command: VoiceCommand }

const THATS_DONE = /^(?:that'?s|it'?s)\s+done\.?$/i
const MARK_IT_DONE =
  /^(?:mark)\s+(?:(?:it|that|this)(?:\s+task)?\s+)?(?:as\s+)?(?:done|complete|finished)\.?$/i
const MARK_NAMED_DONE = /^(?:mark)\s+(.+?)\s+(?:as\s+)?(?:done|complete|finished)\.?$/i
const OPEN_BRIEF = /^open(?:\s+the)?\s+brief\.?$/i
const UNDO = /^(?:undo(?:\s+(?:that|last|it|this))?|take that back)\.?$/i
const BRIEFING = /^(?:brief(?:ing)?(?: me)?|what'?s (?:due )?today|today'?s (?:brief|plan))\.?$/i
const SNOOZE =
  /^(?:snooze|hide)(?:\s+(?:that|this|it)(?:\s+task)?)?(?:\s+(?!until\b|till\b|for\b)(.+?))?\s+(?:until|till|for)\s+(.+)$/i

function cleanTarget(raw: string | undefined): string {
  return (raw ?? '').replace(/^(?:the|a|an)\s+/i, '').replace(/\s+/g, ' ').trim()
}

/** Instant grammar: a small verb list, no model. Still executed through the action gate. */
export function parseVoiceCommand(text: string): VoiceCommand | null {
  const trimmed = text.trim().replace(/[.?!]+$/, '')
  if (!trimmed) return null
  if (OPEN_BRIEF.test(trimmed)) return { type: 'open-brief' }
  if (UNDO.test(trimmed)) return { type: 'undo' }
  if (BRIEFING.test(trimmed)) return { type: 'briefing' }
  if (THATS_DONE.test(trimmed) || MARK_IT_DONE.test(trimmed)) return { type: 'done', query: '' }
  const named = MARK_NAMED_DONE.exec(trimmed)
  if (named?.[1]) return { type: 'done', query: cleanTarget(named[1]) }
  const snooze = SNOOZE.exec(trimmed)
  if (snooze?.[2]) return { type: 'snooze', query: cleanTarget(snooze[1]), when: snooze[2].trim() }
  return null
}

/**
 * Where a Quick Capture / hold-to-talk line should go. Most specific first;
 * anything that isn't an instruction stays a task add.
 */
export function routeVoice(text: string): VoiceRoute {
  const trimmed = text.trim()
  if (!trimmed) return { kind: 'add' }
  if (parseScreenHelp(trimmed)) return { kind: 'screen-help' }
  const help = parseHelpQuery(trimmed)
  if (help) return { kind: 'session', intent: help.intent, target: help.target }
  const open = parseOpenRequest(trimmed)
  if (open) return { kind: 'open', open }
  const command = parseVoiceCommand(trimmed)
  if (command) return { kind: 'command', command }
  if (isScreenCaptureIntent(trimmed)) return { kind: 'screen-capture' }
  return { kind: 'add' }
}

export function voiceChip(route: VoiceRoute): string | null {
  switch (route.kind) {
    case 'session':
      return route.intent === 'kit' ? 'Starts a kit' : route.intent === 'resume' ? 'Resumes a session' : 'Starts a session'
    case 'screen-help':
      return 'Looks at the window'
    case 'screen-capture':
      return null
    case 'open':
      return 'Opens a file'
    case 'command':
      if (route.command.type === 'done') return 'Marks a task done'
      if (route.command.type === 'snooze') return 'Hides a task'
      if (route.command.type === 'undo') return 'Undoes the last change'
      if (route.command.type === 'briefing') return 'Today’s briefing'
      return 'Opens the brief'
    default:
      return null
  }
}

export function voiceSavedLine(route: VoiceRoute): string {
  return route.kind === 'add' ? 'Added' : 'On it'
}
