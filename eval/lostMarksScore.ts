/**
 * Match a checklist against quote-anchored gold constraints.
 * Distortion = a number from the gold quote appears as a different number nearby.
 */

export type ConstraintType = 'deliverable' | 'prohibition' | 'limit' | 'submission' | 'integrity' | 'rubric'

export interface GoldConstraint {
  id: string
  type: ConstraintType
  quote: string
  marks?: number | null
}

export interface GoldBrief {
  id: string
  file: string
  title: string
  constraints: GoldConstraint[]
}

export type ConstraintFate = 'retained' | 'omitted' | 'distorted'

export interface ConstraintRow {
  id: string
  type: ConstraintType
  fate: ConstraintFate
}

export interface BriefScore {
  briefId: string
  arm: string
  rows: ConstraintRow[]
  invented: number
  bullets: number
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim()
}

/** Standalone numbers; digits inside check50 / cs50 are not mark-relevant. */
function numbers(s: string): string[] {
  return s.match(/(?<![A-Za-z])\d+(?:\.\d+)?(?![A-Za-z])/g) ?? []
}

function numberHits(s: string): Array<{ n: string; left: string; right: string }> {
  const out: Array<{ n: string; left: string; right: string }> = []
  const re = /(?<![A-Za-z])\d+(?:\.\d+)?(?![A-Za-z])/g
  let m: RegExpExecArray | null
  const text = s
  while ((m = re.exec(text))) {
    const left = (text.slice(Math.max(0, m.index - 24), m.index).match(/([A-Za-z][A-Za-z0-9.+-]{2,})\s*$/) ?? ['', ''])[1]!
    const right = (
      text.slice(m.index + m[0].length, m.index + m[0].length + 24).match(/^\s*([A-Za-z][A-Za-z0-9.+-]{2,})/) ?? ['', '']
    )[1]!
    out.push({ n: m[0], left: left.toLowerCase(), right: right.toLowerCase() })
  }
  return out
}

function tokens(s: string): string[] {
  return norm(s)
    .split(/[^a-z0-9#.+]+/)
    .filter((t) => t.length >= 4)
}

function overlap(a: string, b: string): number {
  const A = new Set(tokens(a))
  const B = new Set(tokens(b))
  if (A.size === 0) return 0
  let n = 0
  for (const t of A) if (B.has(t)) n++
  return n / A.size
}

function bullets(checklist: string): string[] {
  return checklist
    .split('\n')
    .map((l) => l.replace(/^\s*(?:[-*]|\d+\.)\s*(?:\[[ xX]\]\s*)?/, '').trim())
    .filter((l) => l.length > 8)
}

function quoteIn(hay: string, quote: string): boolean {
  const h = norm(hay)
  const q = norm(quote)
  const nums = numbers(quote)
  if (nums.length > 0 && !nums.every((n) => h.includes(n))) return false
  if (q.length >= 8 && h.includes(q.slice(0, Math.min(80, q.length)))) return true
  return overlap(quote, hay) >= 0.55
}

function distortedIn(hay: string, quote: string): boolean {
  const hits = numberHits(quote)
  if (hits.length === 0) return false
  const h = norm(hay)
  const others = numbers(hay)
  for (const hit of hits) {
    if (h.includes(hit.n)) continue
    const ctx = [hit.left, hit.right].filter((t) => t.length >= 3)
    if (ctx.length === 0) continue
    if (!ctx.some((t) => h.includes(t))) continue
    if (others.some((o) => o !== hit.n)) return true
  }
  return false
}

export function scoreChecklist(gold: GoldBrief, checklist: string, arm: string): BriefScore {
  const lines = bullets(checklist)
  const blob = lines.join('\n')
  const rows: ConstraintRow[] = gold.constraints.map((c) => {
    if (distortedIn(blob, c.quote) && !quoteIn(blob, c.quote)) {
      return { id: c.id, type: c.type, fate: 'distorted' }
    }
    if (quoteIn(blob, c.quote)) return { id: c.id, type: c.type, fate: 'retained' }
    return { id: c.id, type: c.type, fate: 'omitted' }
  })
  let invented = 0
  for (const line of lines) {
    const hit = gold.constraints.some((c) => quoteIn(line, c.quote) || overlap(c.quote, line) >= 0.35)
    if (!hit) invented++
  }
  return { briefId: gold.id, arm, rows, invented, bullets: lines.length }
}

export function byType(scores: BriefScore[]): Record<string, { retained: number; omitted: number; distorted: number; total: number }> {
  const out: Record<string, { retained: number; omitted: number; distorted: number; total: number }> = {}
  for (const s of scores) {
    for (const r of s.rows) {
      const bucket = (out[r.type] ??= { retained: 0, omitted: 0, distorted: 0, total: 0 })
      bucket.total++
      bucket[r.fate]++
    }
  }
  return out
}

/** Pull a checklist out of valid JSON, a broken `"checklist": "..."` string, or markdown bullets. */
export function extractChecklist(content: string): string | null {
  const trimmed = content.trim()
  if (!trimmed) return null
  try {
    const obj = JSON.parse(trimmed) as { checklist?: unknown }
    if (typeof obj.checklist === 'string' && obj.checklist.trim()) return obj.checklist
  } catch {
    // continue
  }
  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start >= 0 && end > start) {
    try {
      const obj = JSON.parse(trimmed.slice(start, end + 1)) as { checklist?: unknown }
      if (typeof obj.checklist === 'string' && obj.checklist.trim()) return obj.checklist
    } catch {
      // continue
    }
  }
  const key = trimmed.search(/"checklist"\s*:\s*"/)
  if (key >= 0) {
    const colon = trimmed.indexOf(':', key)
    const open = trimmed.indexOf('"', colon)
    if (open >= 0) {
      let i = open + 1
      let out = ''
      while (i < trimmed.length) {
        const ch = trimmed[i]!
        if (ch === '\\' && i + 1 < trimmed.length) {
          const next = trimmed[i + 1]!
          out += next === 'n' ? '\n' : next === 't' ? '\t' : next
          i += 2
          continue
        }
        if (ch === '"') break
        out += ch
        i++
      }
      if (out.trim()) return out
    }
  }
  const lines = trimmed.split('\n').filter((l) => /^\s*(?:[-*]|\d+\.|•)\s+/.test(l))
  return lines.length >= 3 ? lines.join('\n') : null
}

export function afterHeader(text: string): string {
  const lines = text.split(/\n/)
  let i = 0
  while (
    i < lines.length &&
    (lines[i]!.startsWith('SOURCE:') ||
      lines[i]!.startsWith('ATTRIBUTION:') ||
      lines[i]!.startsWith('RETRIEVED:') ||
      lines[i]!.startsWith('LICENCE:') ||
      !lines[i]!.trim())
  ) {
    i++
  }
  return lines.slice(i).join('\n')
}

/** Whether a gold quote can survive production's 1,200-character truth slice. */
export function inTruthSlice(quote: string, body: string, limit = 1200): boolean {
  const i = body.indexOf(quote)
  return i >= 0 && i < limit
}

/** Wilson score interval, z=1.96. */
export function wilson(k: number, n: number): { low: number; high: number; p: number } {
  if (n === 0) return { low: 0, high: 0, p: 0 }
  const p = k / n
  const z = 1.96
  const z2 = z * z
  const den = 1 + z2 / n
  const centre = p + z2 / (2 * n)
  const adj = z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n)
  return { p, low: Math.max(0, (centre - adj) / den), high: Math.min(1, (centre + adj) / den) }
}
