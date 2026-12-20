import { randomUUID } from 'node:crypto'
import { isSkipReason, type SkipEntry, type SkipReason } from '@shared/skipLog'
import { getTaskStore } from './taskStore'

interface SkipRow {
  id: string
  source: string
  source_id: string
  subject: string
  sender: string
  reason: string
  detail: string
  created_at: string
}

function toEntry(row: SkipRow): SkipEntry {
  return {
    id: row.id,
    source: row.source,
    sourceId: row.source_id,
    subject: row.subject,
    sender: row.sender,
    reason: isSkipReason(row.reason) ? row.reason : 'gate_no',
    detail: row.detail,
    createdAt: row.created_at
  }
}

export function recordSkip(input: {
  source: string
  sourceId: string
  subject?: string
  sender?: string
  reason: SkipReason
  detail?: string
}): SkipEntry {
  const stored: SkipRow = {
    id: randomUUID(),
    source: input.source,
    source_id: input.sourceId,
    subject: (input.subject ?? '').slice(0, 240),
    sender: (input.sender ?? '').slice(0, 240),
    reason: input.reason,
    detail: (input.detail ?? '').slice(0, 400),
    created_at: new Date().toISOString()
  }
  getTaskStore()
    .prepare(
      `INSERT INTO skip_log (id, source, source_id, subject, sender, reason, detail, created_at)
       VALUES (@id, @source, @source_id, @subject, @sender, @reason, @detail, @created_at)
       ON CONFLICT (source, source_id) DO UPDATE SET
         subject = excluded.subject,
         sender = excluded.sender,
         reason = excluded.reason,
         detail = excluded.detail,
         created_at = excluded.created_at,
         id = skip_log.id`
    )
    .run(stored)
  const row = getTaskStore()
    .prepare<[string, string], SkipRow>(`SELECT * FROM skip_log WHERE source = ? AND source_id = ?`)
    .get(input.source, input.sourceId)
  return toEntry(row ?? stored)
}

export function listSkips(limit = 40): SkipEntry[] {
  return getTaskStore()
    .prepare<[number], SkipRow>(`SELECT * FROM skip_log ORDER BY created_at DESC, rowid DESC LIMIT ?`)
    .all(Math.min(100, Math.max(1, limit)))
    .map(toEntry)
}

export function forgetSkips(): number {
  return getTaskStore().prepare(`DELETE FROM skip_log`).run().changes
}
