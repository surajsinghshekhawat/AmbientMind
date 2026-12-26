/**
 * Arrival traces and freshness for the ambient-energy study.
 * Energy of a day is reconstructed as idle_watts × seconds + Σ extract joules;
 * this module supplies the mailbox timestamps and the freshness axis.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { LaunderingMessage } from './launderingScore'

export function parseSentAt(value: string | undefined): Date | null {
  if (!value) return null
  const t = Date.parse(value)
  return Number.isFinite(t) ? new Date(t) : null
}

export function asLaunderingMessage(raw: Record<string, unknown>): LaunderingMessage {
  if (typeof raw.sender === 'string' && typeof raw.body === 'string' && typeof raw.id === 'string') {
    return raw as unknown as LaunderingMessage
  }
  const to = raw.to
  const recipients = Array.isArray(to)
    ? to.filter((x): x is string => typeof x === 'string' && x.length > 0).join(', ')
    : typeof to === 'string'
      ? to
      : typeof raw.recipients === 'string'
        ? raw.recipients
        : undefined
  return {
    id: String(raw.message_id ?? raw.file_name ?? raw.id ?? ''),
    source: typeof raw.source === 'string' ? raw.source : 'enron',
    kind: 'legit',
    sender: String(raw.from ?? raw.sender ?? ''),
    recipients,
    sentAt: String(raw.date ?? raw.sentAt ?? ''),
    subject: String(raw.subject ?? ''),
    body: String(raw.body ?? '')
  }
}

export function loadMessages(path: string): LaunderingMessage[] {
  return readFileSync(resolve(path), 'utf8')
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => asLaunderingMessage(JSON.parse(line) as Record<string, unknown>))
}

export function messagesOnDay(messages: LaunderingMessage[], dayIso: string): LaunderingMessage[] {
  return messages
    .map((m) => ({ m, at: parseSentAt(m.sentAt) }))
    .filter((row): row is { m: LaunderingMessage; at: Date } => row.at !== null && row.at.toISOString().slice(0, 10) === dayIso)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .map((row) => row.m)
}

export type PolicyKind = 'immediate' | 'batch' | 'end-of-day'

export interface FreshnessRow {
  id: string
  arrivalMs: number
  flushMs: number
  freshnessMs: number
}

export interface FreshnessSummary {
  policy: string
  batchMs: number | null
  n: number
  extractMs: number
  freshnessMsMean: number
  freshnessMsP50: number
  freshnessMsP95: number
  freshnessMsMax: number
  rows: FreshnessRow[]
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0
  const i = Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)))
  return sorted[i]!
}

/** Clock-aligned tumbling windows from the UTC midnight of the first arrival. */
export function freshnessForDay(
  messages: LaunderingMessage[],
  policy: PolicyKind,
  opts: { batchMs?: number; extractMs?: number } = {}
): FreshnessSummary {
  const extractMs = opts.extractMs ?? 0
  const timed = messages
    .map((m) => ({ m, at: parseSentAt(m.sentAt) }))
    .filter((row): row is { m: LaunderingMessage; at: Date } => row.at !== null)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
  if (timed.length === 0) {
    return {
      policy,
      batchMs: opts.batchMs ?? null,
      n: 0,
      extractMs,
      freshnessMsMean: 0,
      freshnessMsP50: 0,
      freshnessMsP95: 0,
      freshnessMsMax: 0,
      rows: []
    }
  }
  const t0 = Date.UTC(timed[0]!.at.getUTCFullYear(), timed[0]!.at.getUTCMonth(), timed[0]!.at.getUTCDate())
  const dayEndMs = (timed.at(-1)!.at.getTime() - t0) + extractMs
  const batchMs = opts.batchMs ?? 15 * 60_000
  const rows: FreshnessRow[] = timed.map(({ m, at }) => {
    const arrivalMs = at.getTime() - t0
    let flushMs = arrivalMs
    if (policy === 'batch') {
      flushMs = (Math.floor(arrivalMs / batchMs) + 1) * batchMs
    } else if (policy === 'end-of-day') {
      flushMs = dayEndMs
    }
    return { id: m.id, arrivalMs, flushMs, freshnessMs: flushMs - arrivalMs + extractMs }
  })
  const sorted = [...rows.map((r) => r.freshnessMs)].sort((a, b) => a - b)
  const sum = sorted.reduce((a, b) => a + b, 0)
  const label = policy === 'batch' ? `batch-${batchMs / 60000}min` : policy
  return {
    policy: label,
    batchMs: policy === 'batch' ? batchMs : null,
    n: rows.length,
    extractMs,
    freshnessMsMean: sum / rows.length,
    freshnessMsP50: percentile(sorted, 0.5),
    freshnessMsP95: percentile(sorted, 0.95),
    freshnessMsMax: sorted.at(-1) ?? 0,
    rows
  }
}

export function reconstructJoulesPerDay(opts: {
  idleDeltaWatts: number
  extractJoules: number
  emails: number
  secondsPerDay?: number
}): { idleJoules: number; extractJoules: number; joulesPerDay: number } {
  const seconds = opts.secondsPerDay ?? 86400
  const idleJoules = opts.idleDeltaWatts * seconds
  return {
    idleJoules,
    extractJoules: opts.extractJoules,
    joulesPerDay: idleJoules + opts.extractJoules
  }
}
