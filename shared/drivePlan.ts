import type { DriveOp } from './desktopGate'

export const DRIVE_PLAN_MAX_OPS = 8

export interface DrivePlan {
  ops: DriveOp[]
}

const KINDS = new Set(['press', 'type', 'scroll'])

/** Screen labels are data. The planner may only name a control, never invent a click from page text. */
export function parseDrivePlan(raw: unknown): DrivePlan | null {
  if (!raw || typeof raw !== 'object') return null
  const list = Array.isArray(raw) ? raw : (raw as { ops?: unknown }).ops
  if (!Array.isArray(list) || list.length === 0) return null
  const ops: DriveOp[] = []
  for (const item of list.slice(0, DRIVE_PLAN_MAX_OPS)) {
    if (!item || typeof item !== 'object') return null
    const row = item as Record<string, unknown>
    const kind = typeof row.kind === 'string' ? row.kind : ''
    if (!KINDS.has(kind)) return null
    if (kind === 'scroll') {
      const dy = typeof row.dy === 'number' && Number.isFinite(row.dy) ? row.dy : 3
      ops.push({ kind: 'scroll', dy })
      continue
    }
    const query = typeof row.query === 'string' ? row.query.trim() : ''
    if (query.length < 2) return null
    if (kind === 'type') {
      const text = typeof row.text === 'string' ? row.text : ''
      if (!text) return null
      ops.push({ kind: 'type', query, text })
      continue
    }
    ops.push({ kind: 'press', query })
  }
  return ops.length ? { ops } : null
}

export function parseDrivePlanJson(text: string): DrivePlan | null {
  const trimmed = text.trim()
  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    return parseDrivePlan(JSON.parse(trimmed.slice(start, end + 1)))
  } catch {
    return null
  }
}
