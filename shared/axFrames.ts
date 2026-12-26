import type { AxFrame, AxFramesResult, AxRect } from './helperProtocol'

const INTERACTIVE = new Set([
  'AXButton',
  'AXCheckBox',
  'AXRadioButton',
  'AXPopUpButton',
  'AXMenuButton',
  'AXLink',
  'AXTab',
  'AXMenuItem',
  'AXComboBox',
  'AXTextField',
  'AXSearchField',
  'AXDisclosureTriangle',
  'AXSwitch'
])

export function parseAxRect(raw: unknown): AxRect | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const x = Number(row.x)
  const y = Number(row.y)
  const width = Number(row.width)
  const height = Number(row.height)
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return null
  return { x, y, width, height }
}

function asLabel(row: Record<string, unknown>): string {
  if (typeof row.label === 'string' && row.label.trim()) return row.label.trim()
  if (typeof row.title === 'string' && row.title.trim()) return row.title.trim()
  return ''
}

export function parseAxFrame(raw: unknown): AxFrame | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const label = asLabel(row)
  const frame = parseAxRect(row.frame)
  if (!label || !frame) return null
  return {
    role: typeof row.role === 'string' ? row.role : '',
    label,
    frame
  }
}

export function parseAxFrames(raw: unknown): AxFrame[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { frames?: unknown }).frames)
      ? (raw as { frames: unknown[] }).frames
      : null
  if (!list) return []
  const frames: AxFrame[] = []
  for (const item of list) {
    const frame = parseAxFrame(item)
    if (frame) frames.push(frame)
  }
  return frames
}

export function parseAxFramesResult(raw: unknown): AxFramesResult | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  return {
    app: typeof row.app === 'string' ? row.app : null,
    bundleId: typeof row.bundleId === 'string' ? row.bundleId : null,
    pid: typeof row.pid === 'number' ? row.pid : 0,
    excluded: row.excluded === true,
    axTrusted: row.axTrusted === true,
    quiet: row.quiet === true,
    windowId: typeof row.windowId === 'number' ? row.windowId : null,
    bounds: parseAxRect(row.bounds),
    title: typeof row.title === 'string' ? row.title : null,
    frames: parseAxFrames(row.frames)
  }
}

export type ScreenHelpIntent = { kind: 'point'; query: string } | { kind: 'explain' }

/** What the click-through overlay draws. Frame is relative to that window. */
export interface GuidePointer {
  label: string
  frame: AxRect
  shape?: 'arrow' | 'box' | 'circle' | 'highlight' | 'ring'
}

const WHERE =
  /^\s*(?:please\s+)?(?:can you\s+)?(?:where(?:'?s| is| are)|find|locate|point(?: me)? to|point at|show me|highlight)\s+(?:the\s+)?(.+?)\s*\??\s*$/i

const EXPLAIN =
  /(?:what does (?:this|that|the) (?:error|message|warning|alert|dialog)|explain (?:this|that|the) (?:error|message|warning|alert)|what(?:'?s| is) (?:this|that) (?:error|warning|message)|what does this mean on (?:my |the |this )?screen)/i

const DESCRIBE_SCREEN =
  /^\s*(?:please\s+)?(?:can you\s+)?(?:(?:tell me|explain)\s+)?(?:what(?:'?s| is) on|describe|explain)\s+(?:my |the |this )?(?:screen|window)(?:\s+and explain(?: it)?)?\s*\??\s*$/i

const LOOK_AT_SCREEN =
  /^\s*(?:please\s+)?(?:can you\s+)?(?:look at|check)\s+(?:my |the |this )?screen(?:\s+and explain(?: it)?)?\s*\??\s*$/i

function cleanQuery(raw: string): string {
  return raw
    .replace(/\bon (?:my |the |this )?screen\b/gi, ' ')
    .replace(/\b(?:button|menu|item|link|tab|field|checkbox|control|icon)\b/gi, ' ')
    .replace(/^(?:the|a|an)\s+/i, '')
    .replace(/[?.!]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Chat or capture instruction: point at a control, or explain the front window. */
export function parseScreenHelp(text: string): ScreenHelpIntent | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  const where = WHERE.exec(trimmed)
  if (where?.[1]) {
    const query = cleanQuery(where[1])
    if (query.length >= 2) return { kind: 'point', query }
  }
  if (EXPLAIN.test(trimmed) || DESCRIBE_SCREEN.test(trimmed) || LOOK_AT_SCREEN.test(trimmed)) {
    return { kind: 'explain' }
  }
  return null
}

function normalize(text: string): string {
  return (text ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim()
}

function tokens(text: string): string[] {
  return normalize(text).split(' ').filter((part) => part.length > 1)
}

function scoreFrame(query: string, frame: AxFrame): number {
  const needle = normalize(query)
  const label = normalize(frame.label)
  if (!needle || !label) return 0
  let score = 0
  if (label === needle) score = 100
  else if (label.startsWith(needle) || needle.startsWith(label)) score = 80
  else if (label.includes(needle) || needle.includes(label)) score = 60
  else {
    const wanted = tokens(query)
    const have = new Set(tokens(frame.label))
    if (wanted.length === 0) return 0
    const hit = wanted.filter((word) => have.has(word)).length
    if (hit === 0) return 0
    score = 20 + Math.round((hit / wanted.length) * 30)
  }
  if (INTERACTIVE.has(frame.role)) score += 8
  const area = frame.frame.width * frame.frame.height
  if (area > 0 && area < 40_000) score += 2
  return score
}

/** Best on-screen control for a "where is X?" query, or null. */
export function matchAxFrame(query: string, frames: readonly AxFrame[]): AxFrame | null {
  const needle = query.trim()
  if (!needle) return null
  let best: AxFrame | null = null
  let bestScore = 0
  for (const frame of frames) {
    const score = scoreFrame(needle, frame)
    if (score < 28) continue
    if (
      score > bestScore ||
      (score === bestScore &&
        best &&
        frame.frame.width * frame.frame.height < best.frame.width * best.frame.height)
    ) {
      best = frame
      bestScore = score
    }
  }
  return best
}
