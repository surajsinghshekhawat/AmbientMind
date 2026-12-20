/**
 * Two thresholds, measured separately:
 *
 * - Extraction drops anything below EXTRACT_MIN_CONFIDENCE (0.6). That is the
 *   floor the eval harness already uses; below it the model is guessing.
 * - Auto-add (skip Suggested) is off until the user opts in. When on, the
 *   default AUTO_ADD_THRESHOLD is 0.9 — conservative on purpose, above the
 *   "high" evidence bucket (0.85) so only a verified quote from a trusted
 *   sender goes straight onto the list.
 *
 * Authority is a hard gate: unverified and blocked senders never auto-add,
 * whatever the score.
 */

import { mayAutoAccept, type AuthorityLevel } from './authority'
import { shouldAutoAccept } from './evidence'

/** Tasks scoring below this are treated as noise and dropped at extraction. */
export const EXTRACT_MIN_CONFIDENCE = 0.6

/**
 * Opt-in auto-add. Shown in Settings. Lower values are clamped; this is the
 * value the toggle turns on.
 */
export const AUTO_ADD_THRESHOLD = 0.9

/** Choices the user can pick once auto-add is on. All sit at or above extract. */
export const AUTO_ADD_CHOICES = [0.7, 0.8, 0.9] as const
export type AutoAddChoice = (typeof AUTO_ADD_CHOICES)[number]

export function isAutoAddChoice(value: number): value is AutoAddChoice {
  return (AUTO_ADD_CHOICES as readonly number[]).includes(value)
}

export function formatConfidence(value: number): string {
  return value.toFixed(1)
}

export interface AutoAddInput {
  authority: AuthorityLevel
  confidence: number
  verified: boolean
  /** Null keeps every extracted task a suggestion. */
  threshold: number | null
}

/**
 * Mail becomes a real task only when the sender is trusted, the quote was
 * found in the message, and the score meets the user-visible threshold.
 */
export function canAutoAdd(input: AutoAddInput): boolean {
  if (input.threshold == null) return false
  if (input.confidence < EXTRACT_MIN_CONFIDENCE) return false
  if (!mayAutoAccept(input.authority)) return false
  return shouldAutoAccept(input.confidence, input.verified, input.threshold)
}
