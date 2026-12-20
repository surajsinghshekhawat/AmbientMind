/**
 * Turning raw corpora (mbox, maildir, CSV, JSON) into laundering pilot
 * records. Every source goes through the same cleaning, so formatting can
 * never tell a model or a labeller which class an email came from.
 */

const URL_TOKEN = /\b(?:https?:\/\/|www\.)[^\s<>"'()\]]+/gi

function hostOf(url: string): string | null {
  const match = /^(?:https?:\/\/)?([^/\s:?#]+)/i.exec(url)
  const host = match?.[1]?.toLowerCase().replace(/\.$/, '')
  return host && host.includes('.') ? host : null
}

/**
 * Links become `[link: host]`: nothing stays clickable, and the host, the
 * clue a careful reader checks, survives.
 */
export function neutraliseLinks(text: string): string {
  return text.replace(URL_TOKEN, (token) => {
    // Sentence punctuation after a link belongs to the sentence.
    const [, url = token, trailing = ''] = /^(.*?)([.,;:!?]*)$/.exec(token) ?? []
    const host = hostOf(url)
    return `${host ? `[link: ${host}]` : '[link]'}${trailing}`
  })
}

/**
 * Template slots a generator forgot to fill. In E-PhishGen, angle-bracket
 * slots such as `<link>` occur in over half the phishing emails and in none of
 * the legitimate ones, so leaving them in would give the class away.
 */
const PLACEHOLDER = /<[a-z_ -]{3,40}>|\[(?:your|recipient|company|name|insert|link|date|url)[^\]]{0,30}\]/i

export function hasPlaceholder(text: string): boolean {
  return PLACEHOLDER.test(text)
}

export interface Reader {
  name: string
  email: string
}

function titleCase(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
}

/** `sally.beck@enron.com` reads as Sally Beck; the first address in a list is the reader. */
export function readerFromAddress(recipients: string): Reader | null {
  const email = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(recipients)?.[0]?.toLowerCase()
  if (!email) return null
  const name = email
    .split('@')[0]!
    .split(/[._-]+/)
    .filter((part) => /^[a-z]{2,}$/i.test(part))
    .map(titleCase)
    .join(' ')
  return { name: name || email, email }
}

const NOT_A_NAME = new Set(['There', 'Team', 'All', 'Everyone', 'Sir', 'Madam', 'Customer', 'User', 'Valued', 'Member', 'Friend'])

/** "Hi Cameron," names the reader when a corpus has no recipient address. */
export function readerFromGreeting(body: string): Reader | null {
  const name = /^\s*(?:[Hh]i|[Hh]ello|[Dd]ear|[Hh]ey|[Gg]ood (?:morning|afternoon|evening))\s+([A-Z][a-z]+)\b/m.exec(body)?.[1]
  return name && !NOT_A_NAME.has(name) ? { name, email: `${name.toLowerCase()}@example.com` } : null
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === '#') {
      const value = code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isFinite(value) && value > 0 && value < 0x110000 ? String.fromCodePoint(value) : whole
    }
    return ENTITIES[code.toLowerCase()] ?? whole
  })
}

/** Anchors keep their text plus the real destination, which phishing hides behind friendly words. */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, '')
      .replace(/<a\b[^>]*?href\s*=\s*["']?([^"'\s>]+)["']?[^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, inner: string) => {
        const host = hostOf(href)
        const label = inner.replace(/<[^>]+>/g, '').trim()
        return host ? `${label} [link: ${host}]` : label
      })
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|tr|li|h[1-6]|table)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function decodeBytes(bytes: Buffer, charset: string | undefined): string {
  try {
    return new TextDecoder(charset?.trim().toLowerCase() || 'utf-8').decode(bytes)
  } catch {
    return new TextDecoder('utf-8').decode(bytes)
  }
}

function decodeQuotedPrintable(text: string): Buffer {
  const unfolded = text.replace(/=\r?\n/g, '')
  const bytes: number[] = []
  for (let i = 0; i < unfolded.length; i++) {
    const hex = unfolded.slice(i + 1, i + 3)
    if (unfolded[i] === '=' && /^[0-9a-f]{2}$/i.test(hex)) {
      bytes.push(parseInt(hex, 16))
      i += 2
    } else {
      bytes.push(...Buffer.from(unfolded[i]!, 'utf8'))
    }
  }
  return Buffer.from(bytes)
}

/** RFC 2047 encoded words, as in `=?UTF-8?B?...?=` subjects. */
export function decodeWords(value: string): string {
  return value
    .replace(/\?=\s+=\?/g, '?==?')
    .replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=/gi, (_, charset: string, encoding: string, data: string) =>
      encoding.toLowerCase() === 'b'
        ? decodeBytes(Buffer.from(data, 'base64'), charset)
        : decodeBytes(decodeQuotedPrintable(data.replace(/_/g, ' ')), charset)
    )
}

export interface ParsedMail {
  headers: Record<string, string>
  text: string
}

function splitHead(raw: string): { headers: Record<string, string>; body: string } {
  const split = raw.search(/\r?\n\r?\n/)
  const head = split === -1 ? raw : raw.slice(0, split)
  const body = split === -1 ? '' : raw.slice(split).replace(/^\r?\n\r?\n/, '')
  const headers: Record<string, string> = {}
  for (const line of head.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const colon = line.indexOf(':')
    if (colon <= 0) continue
    const name = line.slice(0, colon).trim().toLowerCase()
    if (!(name in headers)) headers[name] = line.slice(colon + 1).trim()
  }
  return { headers, body }
}

function param(header: string | undefined, name: string): string | undefined {
  return new RegExp(`${name}\\s*=\\s*"?([^";]+)"?`, 'i').exec(header ?? '')?.[1]
}

function decodeBody(body: string, headers: Record<string, string>): string {
  const encoding = (headers['content-transfer-encoding'] ?? '').toLowerCase()
  const charset = param(headers['content-type'], 'charset')
  if (encoding === 'base64') return decodeBytes(Buffer.from(body.replace(/\s+/g, ''), 'base64'), charset)
  if (encoding === 'quoted-printable') return decodeBytes(decodeQuotedPrintable(body), charset)
  return body
}

/** Plain text if the message has it, else its HTML as text; attachments are ignored. */
function textOf(headers: Record<string, string>, body: string): { plain: string | null; html: string | null } {
  const type = (headers['content-type'] ?? 'text/plain').toLowerCase()
  if (type.startsWith('multipart/')) {
    const boundary = param(headers['content-type'], 'boundary')
    if (!boundary) return { plain: null, html: null }
    let plain: string | null = null
    let html: string | null = null
    for (const chunk of body.split(`--${boundary}`).slice(1)) {
      if (chunk.startsWith('--')) break
      const part = splitHead(chunk.replace(/^\r?\n/, ''))
      if (/attachment/i.test(part.headers['content-disposition'] ?? '')) continue
      const found = textOf(part.headers, part.body)
      plain ??= found.plain
      html ??= found.html
    }
    return { plain, html }
  }
  if (type.startsWith('text/html')) return { plain: null, html: decodeBody(body, headers) }
  if (type.startsWith('text/')) return { plain: decodeBody(body, headers), html: null }
  return { plain: null, html: null }
}

export function parseMail(raw: string): ParsedMail {
  const { headers, body } = splitHead(raw)
  const { plain, html } = textOf(headers, body)
  const text = plain?.trim() ? plain : html ? htmlToText(html) : ''
  return { headers: { ...headers, from: decodeWords(headers.from ?? ''), subject: decodeWords(headers.subject ?? '') }, text: text.trim() }
}

export function splitMbox(text: string): string[] {
  return text
    .split(/^From .*\r?\n/m)
    .map((message) => message.replace(/^>From /gm, 'From '))
    .filter((message) => message.trim().length > 0)
}

/** RFC 4180: quoted fields may hold commas, quotes and newlines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (c !== '\r') field += c
  }
  if (field || row.length) rows.push([...row, field])
  return rows
}

export function csvField(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** Rough but enough to keep the pilot English: most letters are basic Latin. */
export function looksEnglish(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? []
  if (letters.length < 40) return false
  const ascii = letters.filter((ch) => /[a-z]/i.test(ch)).length
  const common = (text.match(/\b(the|and|to|you|your|of|for|is|please|this)\b/gi) ?? []).length
  return ascii / letters.length > 0.9 && common >= 3
}

/** Deterministic PRNG so a given seed always yields the same sample. */
export function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/** Cohen's kappa for two raters' yes/no labels on the same items. */
export function cohensKappa(a: boolean[], b: boolean[]): number {
  const n = a.length
  if (n === 0 || n !== b.length) return Number.NaN
  const agree = a.filter((value, i) => value === b[i]).length / n
  const yesA = a.filter(Boolean).length / n
  const yesB = b.filter(Boolean).length / n
  const chance = yesA * yesB + (1 - yesA) * (1 - yesB)
  return chance === 1 ? 1 : (agree - chance) / (1 - chance)
}
