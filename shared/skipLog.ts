/**
 * Why a scanned message did not become a real task. Recorded at sync time from
 * signals already in hand — bulk headers, the extractor's own verdict, a
 * confidence drop, or the authority gate. No extra model call.
 */

export const SKIP_REASONS = ['bulk', 'gate_no', 'low_confidence', 'authority_blocked', 'classroom_email'] as const
export type SkipReason = (typeof SKIP_REASONS)[number]

export function isSkipReason(value: string): value is SkipReason {
  return (SKIP_REASONS as readonly string[]).includes(value)
}

export const SKIP_REASON_LABEL: Record<SkipReason, string> = {
  bulk: 'Bulk or automated mail',
  gate_no: 'Nothing asked of you',
  low_confidence: 'Too unsure to add',
  authority_blocked: 'Sender is not trusted',
  classroom_email: 'Already imported from Classroom'
}

export interface SkipEntry {
  id: string
  source: string
  sourceId: string
  subject: string
  sender: string
  reason: SkipReason
  detail: string
  createdAt: string
}

/** One line for the overlay and Settings. */
export function skipLine(entry: SkipEntry): string {
  const title = entry.subject.trim() || '(no subject)'
  const label = SKIP_REASON_LABEL[entry.reason]
  return entry.detail ? `${title} — ${label}. ${entry.detail}` : `${title} — ${label}`
}
