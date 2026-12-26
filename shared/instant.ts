/**
 * Instant commands, ported from Freefall's `instant.py`.
 * A match runs with no model. Anything else returns null and goes to the planner.
 *
 * MIT, Freefall: https://github.com/walidboulanouar/freefall
 */

import { stripSpokenFillers } from './spokenFillers'

export const REPEAT_WINDOW_MS = 15_000
export const NOTCH_PX = 120
export const DEFAULT_NOTCHES = 3
export const MAX_NOTCHES = 30
export const MAX_OPEN_CHARS = 60
export const MAX_TYPE_CHARS = 2_000
export const PAGE_FRACTION = 0.85
export const MAX_PAGES = 10

export type InstantIntent =
  | { kind: 'open'; text: string }
  | { kind: 'scroll'; dx: number; dy: number; pages: number }
  | { kind: 'press'; keys: string[] }
  | { kind: 'click'; button: 'left' | 'right'; count: number }
  | { kind: 'type'; text: string }
  | { kind: 'repeat'; dx: number; dy: number; scale: number }

export interface InstantMatchOptions {
  lastScroll?: { at: number; dx: number; dy: number } | null
  now?: number
  platform?: 'mac' | 'win'
  app?: string | null
}

const TASKY =
  /\b(and|then|in|into|on|onto|to|with|for|from|at|about|after|before|until|so|that|which|if)\b|[,;:!?]/i
const ARTICLE = /^(a|an|the|my|some|this|that|new)\b/i
const OPEN_NAME = /^[\w .'&+~/-]+$/
const POLITE =
  /^(?:please\s+|hey\s+(?:freefall|ambi|amby)[,\s]+|(?:freefall|ambi|amby)[,\s]+|can you\s+|could you\s+)+/i
// POLITE already uses the i flag; keep stripping while a prefix remains.
const PLEASE_SUFFIX = /\splease[.!]*$/i
const SCROLL =
  /^scroll\s+(up|down)(?:\s+(?:by\s+)?(\d{1,3})(?:\s+(?:times|notches|steps|lines))?|\s+(a\s+(?:little\s+)?bit|a\s+little|a\s+lot|more))?$/i
const NUM: Record<string, number> = { a: 1, one: 1, '1': 1, two: 2, three: 3, four: 4, five: 5 }
const PAGE_SCROLL =
  /^(?:scroll|go|move)\s+(up|down)\s+(?:by\s+)?(?:(half)\s+(?:a\s+|of\s+a\s+)?|(a|one|two|three|four|five|\d{1,2})\s+(?:full\s+|whole\s+|entire\s+)?)(?:page|screen)s?$/i
const PAGE_KEY = /^page\s+(up|down)$/i
const ANOTHER_PAGE = /^(?:another|one\s+more|next)\s+(?:full\s+)?(?:page|screen)$|^another(?:\s+one)?$/i
const TAB = /^(?:(?:go|switch)\s+to\s+)?(?:the\s+)?(next|previous|prev)\s+tab$/i
const ZOOM = /^zoom\s+(in|out)$/i
const CLICK = /^(?:(double|right)[\s-]+)?click(?:\s+(?:here|there|it|that))?$/i
const REPEAT =
  /^(?:(again|once\s+more|one\s+more\s+time|keep\s+going|keep\s+scrolling|scroll\s+more|more)|((?:a\s+)?(?:little|tiny|bit|wee)(?:\s+bit)?\s+more))$/i

const SHORTCUT_PHRASES: Record<string, string> = {
  find: String.raw`find|find\s+(?:on|in)\s+(?:this\s+|the\s+)?page|(?:open|show)\s+(?:the\s+)?find(?:\s+bar)?|search\s+(?:on\s+)?(?:this|the)\s+page|abr[ea]\s+(?:la\s+)?barra\s+de\s+b[uú]squeda|buscar\s+en\s+(?:la|esta)\s+p[aá]gina`,
  back: String.raw`(?:go\s+)?back|go\s+back\s+a\s+page|(?:ir\s+)?atr[aá]s|vuelve\s+atr[aá]s|volver(?:\s+atr[aá]s)?|regresar`,
  forward: String.raw`go\s+forward|(?:ir\s+)?adelante|avanzar`,
  reload: String.raw`(?:reload|refresh)(?:\s+(?:the|this)\s+page)?|(?:recarga|recargar|actualiza|actualizar)(?:\s+(?:la|esta)\s+p[aá]gina)?`,
  new_tab: String.raw`(?:open\s+)?(?:a\s+)?new\s+tab|(?:abr[ea]\s+)?(?:una\s+)?nueva\s+pesta[nñ]a`,
  undo: String.raw`undo(?:\s+(?:that|it|this))?|deshac(?:er|e)(?:\s+eso)?`
}
const SHORTCUT = new RegExp(
  `^(?:${Object.entries(SHORTCUT_PHRASES)
    .map(([name, rx]) => `(?<${name}>${rx})`)
    .join('|')})$`,
  'i'
)
const BROWSER_ONLY = new Set(['find', 'back', 'forward', 'reload', 'new_tab'])
const BROWSER_NAMES = new Set([
  'chrome',
  'msedge',
  'edge',
  'arc',
  'orion',
  'zen',
  'zen browser',
  'duckduckgo',
  'librewolf',
  'tor browser',
  'mullvad browser',
  'waterfox',
  'floorp',
  'vivaldi',
  'sigmaos',
  'dia',
  'comet',
  'thorium',
  'yandex',
  'whale',
  'naver whale',
  'epiphany',
  'gnome web',
  'konqueror'
])
const BROWSER_FAMILY =
  /^(?:google\s+chrome|chromium|microsoft\s+edge|mozilla\s+firefox|firefox|safari|brave(?:\s+browser)?|opera)(?:\s.*)?$/i

const KEY_NAMES = new Set([
  ...'abcdefghijklmnopqrstuvwxyz0123456789-=[]\\;\',./`'.split(''),
  'return',
  'tab',
  'space',
  'delete',
  'escape',
  'home',
  'end',
  'pageup',
  'pagedown',
  'left',
  'right',
  'down',
  'up',
  'help',
  'capslock',
  'f1',
  'f2',
  'f3',
  'f4',
  'f5',
  'f6',
  'f7',
  'f8',
  'f9',
  'f10',
  'f11',
  'f12',
  'cmd',
  'shift',
  'option',
  'control',
  'fn'
])
const ALIASES: Record<string, string> = {
  command: 'cmd',
  meta: 'cmd',
  super: 'cmd',
  win: 'cmd',
  alt: 'option',
  opt: 'option',
  ctrl: 'control',
  ctl: 'control',
  enter: 'return',
  ret: 'return',
  esc: 'escape',
  backspace: 'delete',
  bksp: 'delete',
  del: 'forwarddelete',
  pgup: 'pageup',
  pgdn: 'pagedown',
  page_up: 'pageup',
  page_down: 'pagedown',
  arrowleft: 'left',
  arrowright: 'right',
  arrowup: 'up',
  arrowdown: 'down',
  spacebar: 'space',
  minus: '-',
  equal: '=',
  equals: '=',
  plus: '+'
}

const COMMON_TLDS = new Set([
  'com',
  'org',
  'net',
  'edu',
  'gov',
  'io',
  'ai',
  'app',
  'dev',
  'co',
  'uk',
  'in',
  'us',
  'info',
  'me',
  'tv',
  'cc'
])

export function isBrowser(app: string | null | undefined): boolean {
  if (!app) return false
  const name = app.trim().toLowerCase().replace(/\.exe$/, '')
  return BROWSER_NAMES.has(name) || BROWSER_FAMILY.test(name)
}

function quoted(raw: string): string | null {
  const s = raw.trim()
  if (s.length >= 2 && s[0] === s[s.length - 1] && (s[0] === '"' || s[0] === "'" || s[0] === '“')) {
    return s.slice(1, -1)
  }
  if (s.length >= 2 && s[0] === '“' && s[s.length - 1] === '”') return s.slice(1, -1)
  return null
}

function instantLink(name: string): string | null {
  const host = name.split(/[/#?]/, 1)[0] ?? name
  const [domain, port] = host.split(':')
  if (!domain) return null
  const lower = domain.toLowerCase()
  const local =
    (/^(com|org|net|io)\./.test(lower) && domain.split('.').length >= 3) ||
    /\.(app|exe|txt|md|pdf|docx|xlsx)$/.test(lower) ||
    lower === 'zoom.us' ||
    lower === 'draw.io' ||
    lower === 'battle.net'
  const tld = lower.split('.').pop() ?? ''
  const real = COMMON_TLDS.has(tld)
  if (!local && real && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(domain) && (!port || /^\d+$/.test(port))) {
    return `https://${name}`
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(name)) return name
  return null
}

export function parseCombo(combo: string): string[] | null {
  const text = combo.trim()
  if (text === '+') return null
  let parts = text.replace(/ /g, '').split('+')
  if (parts.length && parts[parts.length - 1] === '' && text.endsWith('++')) {
    parts = [...parts.slice(0, -2), '+']
  }
  const keys: string[] = []
  for (const part of parts) {
    if (!part) return null
    const key = normalizeKey(part)
    if (!key) return null
    keys.push(key)
  }
  return keys.length ? keys : null
}

function normalizeKey(name: string): string | null {
  let key = name.trim().toLowerCase()
  if (!key) return null
  if (key.length === 1 && KEY_NAMES.has(key)) return key
  key = ALIASES[key] ?? key
  return KEY_NAMES.has(key) ? key : null
}

function shortcutKeys(name: string, platform: 'mac' | 'win'): string[] {
  const mac = platform === 'mac'
  if (name === 'back') return mac ? ['cmd', '['] : ['option', 'left']
  if (name === 'forward') return mac ? ['cmd', ']'] : ['option', 'right']
  const key = { find: 'f', reload: 'r', new_tab: 't', undo: 'z' }[name]
  return [mac ? 'cmd' : 'control', key ?? 'z']
}

function scrollIntent(dx: number, dy: number, pages = 0): InstantIntent {
  return { kind: 'scroll', dx, dy, pages }
}

/** The instant command `text` asks for, or null so the planner can decide. */
export function matchInstant(text: string, options: InstantMatchOptions = {}): InstantIntent | null {
  if (typeof text !== 'string' || text.trim().includes('\n') || text.length > MAX_TYPE_CHARS + 16) return null
  const platform = options.platform ?? 'mac'
  let request = stripSpokenFillers(text).replace(POLITE, '')
  const please = PLEASE_SUFFIX.exec(request)
  if (please) request = request.slice(0, please.index).replace(/,$/, '').trimEnd()

  const openLink = /^open\s+(.+)$/i.exec(request)
  if (openLink?.[1]) {
    const rest = openLink[1]
    const quotedRest = quoted(rest)
    if (quotedRest !== null || !/\s/.test(rest)) {
      let link = instantLink(quotedRest ?? rest)
      if (
        quotedRest === null &&
        rest.endsWith('.') &&
        !/[/#?]/.test(rest) &&
        (link === null || !link.startsWith('https://'))
      ) {
        const retry = instantLink(rest.slice(0, -1))
        if (retry?.startsWith('https://')) link = retry
      }
      if (link) return { kind: 'open', text: link }
    }
  }

  const s = request.replace(/’/g, "'").replace(/[ .!]+$/g, '').trim()
  if (!s) return null
  const low = s.toLowerCase()
  const verbMatch = /^(\S+)(?:\s+(.*))?$/s.exec(s)
  if (!verbMatch) return null
  const verb = verbMatch[1]!.toLowerCase()
  const rest = (verbMatch[2] ?? '').trim()

  if (![...s].some((ch) => `"'“”‘«»`.includes(ch))) {
    const shortcut = SHORTCUT.exec(low.normalize('NFC').replace(/^[¡¿]/, '').trim())
    const group = shortcut?.groups
      ? Object.entries(shortcut.groups).find(([, value]) => value)?.[0]
      : undefined
    if (group) {
      if (BROWSER_ONLY.has(group) && !isBrowser(options.app)) return null
      return { kind: 'press', keys: shortcutKeys(group, platform) }
    }
  }

  if (verb === 'type' && rest) {
    const q = quoted(rest)
    let body = q ?? rest
    if (q === null && (ARTICLE.test(body) || TASKY.test(body))) return null
    if (!body || body.length > MAX_TYPE_CHARS || body.includes('\n')) return null
    return { kind: 'type', text: body }
  }

  if (verb === 'open' && rest) {
    let name = rest.replace(/^(the|my)\s+/i, '').trim()
    name = name.replace(/\s(app|application)$/i, '').trim()
    name = name.replace(/\sfolder$/i, '').trim()
    if (
      !name ||
      name.length > MAX_OPEN_CHARS ||
      name.split(/\s+/).length > 4 ||
      !OPEN_NAME.test(name) ||
      ARTICLE.test(name) ||
      TASKY.test(name) ||
      /\b(in|inside|on)\b/i.test(name) ||
      ['tab', 'window', 'it', 'this', 'that', 'up', 'a new tab', 'new tab'].includes(name.toLowerCase())
    ) {
      return null
    }
    return { kind: 'open', text: name }
  }

  const scroll = SCROLL.exec(low)
  if (scroll) {
    const sign = scroll[1] === 'down' ? 1 : -1
    let notches = DEFAULT_NOTCHES
    if (scroll[2]) {
      notches = Number(scroll[2])
      if (notches < 1 || notches > MAX_NOTCHES) return null
    } else if (scroll[3]) {
      const word = scroll[3]
      notches = word.includes('lot') ? 8 : word === 'more' ? DEFAULT_NOTCHES : 1
    }
    return scrollIntent(0, sign * notches * NOTCH_PX)
  }

  const page = PAGE_SCROLL.exec(low)
  if (page) {
    const sign = page[1] === 'down' ? 1 : -1
    if (page[2]) return scrollIntent(0, 0, sign * 0.5)
    const n = NUM[page[3] ?? ''] ?? Number(page[3])
    if (!Number.isFinite(n) || n < 1 || n > MAX_PAGES) return null
    return scrollIntent(0, 0, sign * n)
  }

  const pageKey = PAGE_KEY.exec(low)
  if (pageKey) return scrollIntent(0, 0, pageKey[1] === 'down' ? 1 : -1)

  if (ANOTHER_PAGE.test(low)) {
    const last = options.lastScroll
    const now = options.now
    if (last && now != null && now - last.at >= 0 && now - last.at <= REPEAT_WINDOW_MS && (last.dx || last.dy)) {
      return { kind: 'repeat', dx: last.dx, dy: last.dy, scale: 1 }
    }
    if (low.startsWith('another') && !low.includes('page') && !low.includes('screen')) return null
    return scrollIntent(0, 0, 1)
  }

  const tab = TAB.exec(low)
  if (tab) {
    return {
      kind: 'press',
      keys: tab[1] === 'next' ? ['control', 'tab'] : ['control', 'shift', 'tab']
    }
  }

  const zoom = ZOOM.exec(low)
  if (zoom) {
    const mod = platform === 'mac' ? 'cmd' : 'control'
    return { kind: 'press', keys: zoom[1] === 'in' ? [mod, '='] : [mod, '-'] }
  }

  if (verb === 'press' && rest) {
    let chord = rest.replace(/^(the\s+)/i, '')
    chord = chord.replace(/\s(key|keys)$/i, '').trim()
    const words = chord.replace(/\+/g, ' ').split(/\s+/).filter(Boolean)
    if (!words.length || words.length > 5) return null
    const keys = parseCombo(words.join('+'))
    if (!keys) return null
    return { kind: 'press', keys }
  }

  const click = CLICK.exec(low)
  if (click) {
    if (click[1] === 'double') return { kind: 'click', button: 'left', count: 2 }
    if (click[1] === 'right') return { kind: 'click', button: 'right', count: 1 }
    return { kind: 'click', button: 'left', count: 1 }
  }

  const repeat = REPEAT.exec(low)
  const last = options.lastScroll
  const now = options.now
  if (repeat && last && now != null && now - last.at >= 0 && now - last.at <= REPEAT_WINDOW_MS && (last.dx || last.dy)) {
    return { kind: 'repeat', dx: last.dx, dy: last.dy, scale: repeat[2] ? 0.5 : 1 }
  }
  return null
}

export function scrollDy(intent: Extract<InstantIntent, { kind: 'scroll' | 'repeat' }>, frameHeight = 900): number {
  if (intent.kind === 'repeat') {
    const scaled = Math.round(intent.dy * intent.scale)
    return Math.sign(intent.dy) * Math.max(40, Math.abs(scaled) || 40)
  }
  if (intent.pages) {
    const dy = Math.round(Math.abs(intent.pages) * frameHeight * PAGE_FRACTION)
    return Math.sign(intent.pages) * Math.max(NOTCH_PX, dy)
  }
  return intent.dy
}

/** Desktop lines the planner should turn into command lines after a grammar miss. */
export function looksDesktop(text: string): boolean {
  const line = text.trim().replace(POLITE, '')
  return /^(click|double[\s-]+click|right[\s-]+click|scroll|type|press|open|point|zoom|page\s+(up|down)|find|reload|refresh|go\s+back|new\s+tab|next\s+tab|previous\s+tab)\b/i.test(
    line
  )
}
