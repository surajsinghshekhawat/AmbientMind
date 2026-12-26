import { parseFilePath, parseHttpUrl } from './actions'
import { parseGuideDraw } from './guideDraw'
import { normalizeSpoken } from './spokenCommand'

export type CompanionIntent =
  | { kind: 'remember'; fact: string }
  | { kind: 'forget'; query: string }
  | { kind: 'role'; role: 'student' | 'teacher' | 'both' }
  | { kind: 'drive-press'; query: string }
  | { kind: 'drive-type'; query: string; text: string }
  | { kind: 'drive-scroll'; dy: number }
  | { kind: 'drive-move'; query: string }
  | { kind: 'guide-draw'; shape: 'arrow' | 'box' | 'circle' | 'highlight'; query: string }
  | { kind: 'guide-clear' }
  | { kind: 'open-app'; name: string }
  | { kind: 'new-tab' }
  | { kind: 'search'; query: string }
  | { kind: 'web-search'; query: string; engine: 'duckduckgo' | 'google' }
  | { kind: 'drive-plan' }
  | { kind: 'stop' }

const REMEMBER =
  /^(?:please\s+)?(?:remember that|don't forget that|do not forget that|remember(?!\s+to\b)|don't forget(?!\s+to\b)|do not forget(?!\s+to\b))\s+(.+)$/i
const FORGET = /^(?:please\s+)?(?:forget|stop remembering|don't remember)\s+(.+)$/i
const ROLE =
  /^(?:i(?:'m| am)\s+(?:a\s+)?)(student|teacher|professor|instructor)s?\.?$/i
const PRESS =
  /^(?:please\s+)?(?:click|press|tap|hit)\s+(?:on\s+)?(?:the\s+)?(.+?)(?:\s+button|\s+link|\s+tab)?\.?$/i
const TYPE =
  /^(?:please\s+)?(?:type|fill|enter)\s+(.+?)\s+(?:in|into|in the)\s+(?:the\s+)?(.+)$/i
const SCROLL = /^(?:please\s+)?scroll\s+(down|up|a bit|a little)(?:\s+please)?\.?$/i
const SEARCH = /^(?:please\s+)?(?:search(?:\s+for)?|find on (?:the )?page|find)\s+(.+)$/i
const WEB_SEARCH =
  /^(?:please\s+)?(?:search(?:\s+the)?\s+web(?:\s+for)?|search online(?:\s+for)?|look up)\s+(.+)$/i
const GOOGLE = /^(?:please\s+)?google(?:\s+for)?\s+(.+)$/i
const OPEN_APP = /^(?:please\s+)?(?:open|launch|start)\s+(?:the\s+)?(.+)$/i
const NEW_TAB = /^(?:please\s+)?(?:open\s+)?(?:a\s+)?new\s+tab\.?$/i
const MOVE =
  /^(?:please\s+)?(?:move(?:\s+the)?(?:\s+cursor|\s+mouse|\s+pointer)?\s+to|hover(?:\s+over)?)\s+(?:the\s+)?(.+)$/i
const STOP = /^(?:please\s+)?(?:stop|cancel|never mind|abort)\.?$/i
const PLAN = /^(?:please\s+)?(?:do this|do that|go ahead|finish this|carry on)\.?$/i

function clean(raw: string): string {
  return raw
    .replace(/[?.!]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function looksLikePathOrUrl(name: string): boolean {
  return Boolean(parseHttpUrl(name) || parseFilePath(name) || /[\\/]/.test(name) || /\.[a-z0-9]{2,4}$/i.test(name))
}

/** Instant grammar for Drive, memory and built-ins. Guide stays in parseScreenHelp. */
export function parseCompanionIntent(text: string): CompanionIntent | null {
  const trimmed = normalizeSpoken(text)
  if (!trimmed) return null

  if (STOP.test(trimmed)) return { kind: 'stop' }
  if (PLAN.test(trimmed)) return { kind: 'drive-plan' }
  if (NEW_TAB.test(trimmed)) return { kind: 'new-tab' }

  const drawing = parseGuideDraw(trimmed)
  if (drawing?.kind === 'clear') return { kind: 'guide-clear' }
  if (drawing?.kind === 'draw') return { kind: 'guide-draw', shape: drawing.shape, query: drawing.query }

  const role = ROLE.exec(trimmed)
  if (role?.[1]) {
    const word = role[1].toLowerCase()
    if (word === 'student') return { kind: 'role', role: 'student' }
    return { kind: 'role', role: 'teacher' }
  }

  const remember = REMEMBER.exec(trimmed)
  if (remember?.[1]) {
    const fact = clean(remember[1])
    if (fact.length >= 2) return { kind: 'remember', fact }
  }

  const forget = FORGET.exec(trimmed)
  if (forget?.[1]) {
    const query = clean(forget[1])
    if (query.length >= 2) return { kind: 'forget', query }
  }

  const scroll = SCROLL.exec(trimmed)
  if (scroll?.[1]) {
    const dir = scroll[1].toLowerCase()
    return { kind: 'drive-scroll', dy: dir === 'up' ? -3 : 3 }
  }

  const typed = TYPE.exec(trimmed)
  if (typed?.[1] && typed[2]) {
    return { kind: 'drive-type', query: clean(typed[2]), text: clean(typed[1]) }
  }

  const press = PRESS.exec(trimmed)
  if (press?.[1]) {
    const query = clean(press[1])
    if (query.length >= 2) return { kind: 'drive-press', query }
  }

  const web = WEB_SEARCH.exec(trimmed)
  if (web?.[1]) {
    const query = clean(web[1])
    if (query.length >= 2) return { kind: 'web-search', query, engine: 'duckduckgo' }
  }

  const google = GOOGLE.exec(trimmed)
  if (google?.[1] && !/^chrome$/i.test(google[1].trim())) {
    const query = clean(google[1])
    if (query.length >= 2) return { kind: 'web-search', query, engine: 'google' }
  }

  const move = MOVE.exec(trimmed)
  if (move?.[1]) {
    const query = clean(move[1])
    if (query.length >= 2) return { kind: 'drive-move', query }
  }

  const search = SEARCH.exec(trimmed)
  if (search?.[1] && !/^where\b/i.test(trimmed)) {
    const query = clean(search[1])
    if (query.length >= 2) return { kind: 'search', query }
  }

  const open = OPEN_APP.exec(trimmed)
  if (open?.[1]) {
    const name = clean(open[1]).replace(/\s+(?:application|app)$/i, '')
    if (name.length >= 2 && !looksLikePathOrUrl(name) && !/^https?:/i.test(name)) {
      return { kind: 'open-app', name }
    }
  }

  return null
}
