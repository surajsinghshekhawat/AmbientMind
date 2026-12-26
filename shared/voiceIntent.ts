import { parseOpenRequest } from './actions'
import { parseScreenHelp } from './axFrames'
import { parseGuideDraw } from './guideDraw'
import { parseCompanionIntent, type CompanionIntent } from './intent'
import { parseHelpQuery } from './session'
import { lastSpokenClause, normalizeSpoken, parseCorrection, stripTaskLead } from './spokenCommand'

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
  if (parseScreenHelp(trimmed)) return false
  if (DIRECT.test(trimmed)) return true
  return FROM_SCREEN.test(trimmed) && ACTION.test(trimmed)
}

export type VoiceCommand =
  | { type: 'done'; query: string }
  | { type: 'snooze'; query: string; when: string }
  | { type: 'delete'; query: string }
  | { type: 'open-brief' }
  | { type: 'open-settings' }
  | { type: 'undo' }
  | { type: 'briefing' }

export type VoiceRoute =
  | { kind: 'add' }
  | { kind: 'session'; intent: 'start' | 'resume' | 'kit'; target: string }
  | { kind: 'screen-help' }
  | { kind: 'screen-capture' }
  | { kind: 'open'; open: { kind: 'open_url'; url: string } | { kind: 'open_path'; path: string } }
  | { kind: 'command'; command: VoiceCommand }
  | { kind: 'drive'; intent: CompanionIntent }
  | { kind: 'memory'; intent: CompanionIntent }
  | { kind: 'correct'; undo: true; then: VoiceRoute }
  | { kind: 'mail' }
  | { kind: 'chat' }

const THATS_DONE = /^(?:that'?s|it'?s)\s+done\.?$/i
const MARK_IT_DONE =
  /^(?:mark)\s+(?:(?:it|that|this)(?:\s+task)?\s+)?(?:as\s+)?(?:done|complete|finished)\.?$/i
const MARK_NAMED_DONE = /^(?:mark)\s+(.+?)\s+(?:as\s+)?(?:done|complete|finished)\.?$/i
const OPEN_BRIEF = /^open(?:\s+the)?\s+brief\.?$/i
const UNDO = /^(?:undo(?:\s+(?:that|last|it|this))?|take that back)\.?$/i
const BRIEFING = /^(?:brief(?:ing)?(?: me)?|what'?s (?:due )?today|today'?s (?:brief|plan))\.?$/i
const SNOOZE =
  /^(?:snooze|hide)(?:\s+(?:that|this|it)(?:\s+task)?)?(?:\s+(?!until\b|till\b|for\b)(.+?))?\s+(?:until|till|for)\s+(.+)$/i
const OPEN_SETTINGS =
  /^(?:(?:open|show|go to)\s+(?:the\s+)?(?:ambient\s*mind\s+|your\s+|app\s+)?settings|settings)$/i
const DELETE_THIS =
  /^(?:remove|delete)\s+(?:(?:that|this|it)(?:\s+task)?|(?:the\s+)?last(?:\s+task)?|(?:the\s+)?task)$/i
const DELETE_BOTH =
  /(?:^|\b)(?:remove|delete)\s+(?:both|all)(?:\s+of)?(?:\s+(?:the\s+)?)?(?:tasks?)?$/i
const DELETE_TALK =
  /\b(?:remove|delete)\b[\s\S]*\btasks?\b|\btasks?\b[\s\S]*\b(?:remove|delete)\b/i
const DELETE_NAMED =
  /^(?:remove|delete|drop)\s+(?:the\s+)?(?:task|todo|to-do|reminder)\s+(.+)$/i
const DELETE_TRAILING =
  /^(?:remove|delete)\s+(?:the\s+)?(.+?)\s+(?:task|todo|reminder)$/i
const DELETE_FROM_LIST =
  /^(?:remove|delete|take)\s+(.+?)\s+(?:off|from)\s+(?:my\s+)?(?:task\s+|to-do\s+)?list$/i
const OPEN_GMAIL = /^(?:open|launch|go to)\s+(?:my\s+)?g-?mail$/i
const MAIL_ASK =
  /^(?:check|read|explain|summarize|summarise|any|what(?:'?s| is| are)?|look at|go through|show|tell me(?: about)?)\b/i
const GREETING =
  /^(?:hi|hello|hey|yo|hiya|good\s+(?:morning|afternoon|evening)|thanks|thank you|how are you(?: doing)?|what'?s up|sup)(?:\s+there)?[.!?]*$/i
const QUESTION =
  /^(?:what|why|how|when|who|where|which|whom|whose|can you|could you|would you|will you|is|are|am|do|does|did|should)\b/i
const ASSISTANT_ASK =
  /^(?:explain|describe|summarize|summarise|tell me|what am i|what are we|change this setting|change that setting|what can you do|who are you)\b/i
const TASK_WRAPPER =
  /\b(?:(?:add|create|make|save)\s+(?:a\s+|an\s+)?(?:new\s+)?(?:task|todo|to-do|reminder)|(?:set|add|put)\s+(?:a\s+)?reminder|remind me|remember to|don'?t forget|do not forget|i need to|i have to|need to|note to self|(?:^|\s)(?:todo|to-do)\b)/i
const DUE =
  /\b(?:tomorrow|tmrw|today|tonight|eod|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week|in\s+(?:\d+|a couple of|a few|an?|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty-five|forty)\s+(?:min(?:ute)?s?|hours?|hrs?|days?|weeks?)|(?:at|by)\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)|by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|tonight))\b/i
const BARE_TODO =
  /^(?:buy|email|e-mail|call|finish|send|pay|book|submit|pick(?:\s+up)?|drop|cancel|fix|check|wash|renew|water|stretch|watch|put|file|write|read|study|complete|prepare|clean|order|schedule|text|message|remove|update|move|get|make|do|pack|return|reply|review|print|charge|fill|take|bring|meet|visit|attend|apply|register|collect|download|upload|install)\b/i
const CONVERSATION =
  /\b(?:i told you|you didn'?t|you did not|that'?s dumb|that is dumb|that'?s wrong|you misunderstood|i didn'?t mean|i was just|just talking|can you hear|are you (?:there|listening)|what happened)\b/i

/** Greetings, thanks, and ordinary questions. Tasks stay tasks. */
export function isChatUtterance(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed) return false
  if (GREETING.test(trimmed)) return true
  if (/\?\s*$/.test(trimmed)) return true
  if (ASSISTANT_ASK.test(trimmed)) return true
  return QUESTION.test(trimmed)
}

export function isMailAsk(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed || OPEN_GMAIL.test(trimmed)) return false
  if (!/\b(?:g-?mail|e-?mails?|inbox|mail)\b/i.test(trimmed)) return false
  return MAIL_ASK.test(trimmed) || /\?\s*$/.test(trimmed)
}

export function greetingReply(text: string): string | null {
  const trimmed = text.trim()
  if (!GREETING.test(trimmed)) return null
  if (/^thank/i.test(trimmed)) return "You're welcome."
  if (/how are you/i.test(trimmed)) return "I'm here. What do you need?"
  return 'Hi. What do you need?'
}

/**
 * Instant add, no model: wrappers, a due time, or a short todo verb.
 * Anything else that missed the grammar goes to the model, the way Freefall
 * sends a miss to the planner instead of saving the words.
 */
export function looksLikeTask(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed || isChatUtterance(trimmed) || CONVERSATION.test(trimmed)) return false
  const spoken = normalizeSpoken(trimmed) || trimmed
  if (CONVERSATION.test(spoken) || isChatUtterance(spoken)) return false
  if (/^get rid\b/i.test(spoken) || /^get rid\b/i.test(trimmed)) return false
  if (TASK_WRAPPER.test(trimmed) || TASK_WRAPPER.test(spoken)) return true
  const stripped = stripTaskLead(trimmed)
  if (stripped && stripped.toLowerCase() !== spoken.toLowerCase()) return true
  if (DUE.test(spoken) || DUE.test(trimmed)) return true
  return BARE_TODO.test(spoken) && spoken.split(/\s+/).filter(Boolean).length <= 14
}

function cleanTarget(raw: string | undefined): string {
  return (raw ?? '').replace(/^(?:the|a|an)\s+/i, '').replace(/\s+/g, ' ').trim()
}

/** Instant grammar: a small verb list, no model. Still executed through the action gate. */
export function parseVoiceCommand(text: string): VoiceCommand | null {
  const trimmed = text.trim().replace(/[.?!]+$/, '')
  if (!trimmed) return null
  if (OPEN_BRIEF.test(trimmed)) return { type: 'open-brief' }
  if (OPEN_SETTINGS.test(trimmed)) return { type: 'open-settings' }
  if (UNDO.test(trimmed)) return { type: 'undo' }
  if (BRIEFING.test(trimmed)) return { type: 'briefing' }
  if (DELETE_THIS.test(trimmed)) return { type: 'delete', query: '' }
  if (DELETE_BOTH.test(trimmed)) return { type: 'delete', query: 'both' }
  const namedTask = DELETE_NAMED.exec(trimmed)
  if (namedTask?.[1]) return { type: 'delete', query: cleanTarget(namedTask[1]) }
  const trailingTask = DELETE_TRAILING.exec(trimmed)
  if (trailingTask?.[1]) return { type: 'delete', query: cleanTarget(trailingTask[1]) }
  const fromList = DELETE_FROM_LIST.exec(trimmed)
  if (fromList?.[1]) return { type: 'delete', query: cleanTarget(fromList[1]) }
  if (THATS_DONE.test(trimmed) || MARK_IT_DONE.test(trimmed)) return { type: 'done', query: '' }
  const named = MARK_NAMED_DONE.exec(trimmed)
  if (named?.[1]) return { type: 'done', query: cleanTarget(named[1]) }
  const snooze = SNOOZE.exec(trimmed)
  if (snooze?.[2]) return { type: 'snooze', query: cleanTarget(snooze[1]), when: snooze[2].trim() }
  return null
}

/**
 * Where a Quick Capture / hold-to-talk line should go. Most specific first.
 * A grammar miss that still looks like a task is added. Any other miss goes
 * to the model, and is never saved as a task just because the rules missed.
 */
function routeSpoken(trimmed: string): VoiceRoute {
  if (parseGuideDraw(trimmed)) {
    const drawing = parseCompanionIntent(trimmed)
    if (drawing) return { kind: 'drive', intent: drawing }
  }
  if (parseScreenHelp(trimmed)) return { kind: 'screen-help' }
  const command = parseVoiceCommand(trimmed)
  if (command) return { kind: 'command', command }
  if (OPEN_GMAIL.test(trimmed)) return { kind: 'open', open: { kind: 'open_url', url: 'https://mail.google.com/mail/' } }
  const companion = parseCompanionIntent(trimmed)
  if (companion) {
    if (companion.kind === 'remember' || companion.kind === 'forget' || companion.kind === 'role') {
      return { kind: 'memory', intent: companion }
    }
    return { kind: 'drive', intent: companion }
  }
  const help = parseHelpQuery(trimmed)
  if (help) return { kind: 'session', intent: help.intent, target: help.target }
  if (OPEN_GMAIL.test(trimmed)) return { kind: 'open', open: { kind: 'open_url', url: 'https://mail.google.com/mail/' } }
  const open = parseOpenRequest(trimmed)
  if (open) return { kind: 'open', open }
  if (isScreenCaptureIntent(trimmed)) return { kind: 'screen-capture' }
  if (isMailAsk(trimmed)) return { kind: 'mail' }
  if (isChatUtterance(trimmed)) return { kind: 'chat' }
  if (DELETE_TALK.test(trimmed)) {
    return { kind: 'command', command: { type: 'delete', query: /\b(?:both|all)\b/i.test(trimmed) ? 'both' : '' } }
  }
  return looksLikeTask(trimmed) ? { kind: 'add' } : { kind: 'chat' }
}

export function routeVoice(text: string): VoiceRoute {
  const trimmed = text.trim()
  if (!trimmed) return { kind: 'add' }
  const correction = parseCorrection(trimmed)
  if (correction) {
    const then = correction.rest ? routeVoice(correction.rest) : { kind: 'command' as const, command: { type: 'undo' as const } }
    return { kind: 'correct', undo: true, then: then.kind === 'add' ? { kind: 'chat' } : then }
  }
  const last = lastSpokenClause(trimmed)
  if (last !== trimmed) {
    const lastRoute = routeVoice(last)
    // A trailing fragment like "pdf" from a URL is chat now, not add. Keep
    // looking at the whole line unless the last clause is a real command.
    if (lastRoute.kind !== 'add' && lastRoute.kind !== 'chat') return lastRoute
  }
  const spoken = normalizeSpoken(trimmed)
  const routed = routeSpoken(spoken || trimmed)
  if (routed.kind !== 'add') return routed
  if (spoken && spoken !== trimmed) return routed
  return routeSpoken(trimmed)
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
    case 'drive':
      return route.intent.kind === 'drive-press' ? 'Presses a control' : 'Acts on the window'
    case 'memory':
      return 'Remembers that'
    case 'correct':
      return 'Fixes the last mistake'
    case 'mail':
      return 'Reads your mail'
    case 'chat':
      return 'Answers'
    case 'command':
      if (route.command.type === 'done') return 'Marks a task done'
      if (route.command.type === 'snooze') return 'Hides a task'
      if (route.command.type === 'undo') return 'Undoes the last change'
      if (route.command.type === 'briefing') return 'Today’s briefing'
      if (route.command.type === 'delete') return 'Removes a task'
      if (route.command.type === 'open-settings') return 'Opens settings'
      return 'Opens the brief'
    default:
      return null
  }
}

export function voiceSavedLine(route: VoiceRoute): string {
  return route.kind === 'add' ? 'Added' : route.kind === 'correct' ? 'On it' : 'On it'
}
