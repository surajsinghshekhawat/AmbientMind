import { matchAxFrame } from './axFrames'
import type { AxFrame } from './helperProtocol'

export type DriveMode = 'guide' | 'drive'
export type DriveOp =
  | { kind: 'press'; query: string }
  | { kind: 'type'; query: string; text: string }
  | { kind: 'scroll'; dy: number }

export interface DriveObservation {
  app: string | null
  bundleId: string | null
  windowId: number | null
  frames: readonly AxFrame[]
}

export type GateStatus = 'allow' | 'ask' | 'deny' | 'point_only'

export interface GateVerdict {
  status: GateStatus
  reason: string
  target: AxFrame | null
}

const SEND_LIKE = /\b(send|submit|delete|pay|purchase|buy|return|post|grade|publish|share)\b/i
const SECURE_ROLE = /secure|password/i

export function fingerprintObservation(observation: DriveObservation): string {
  const labels = observation.frames
    .map((frame) => `${frame.role}:${frame.label}:${Math.round(frame.frame.x)}:${Math.round(frame.frame.y)}`)
    .sort()
    .join('|')
  return [observation.bundleId ?? '', observation.windowId ?? '', observation.app ?? '', labels].join('#')
}

function isSecure(frame: AxFrame): boolean {
  return SECURE_ROLE.test(frame.role) || SECURE_ROLE.test(frame.label)
}

/**
 * Model proposes; this decides. Guide never presses. Drive always asks.
 * Screen labels are matched, never treated as orders.
 */
export function gateDrive(input: {
  mode: DriveMode
  op: DriveOp
  observation: DriveObservation
  fingerprint: string
  approvedFingerprint?: string | null
}): GateVerdict {
  if (input.approvedFingerprint && input.approvedFingerprint !== input.fingerprint) {
    return { status: 'deny', reason: 'The window changed, so that approval no longer counts.', target: null }
  }

  if (input.op.kind === 'scroll') {
    if (input.mode === 'guide') {
      return { status: 'point_only', reason: 'Guide does not scroll.', target: null }
    }
    return { status: 'allow', reason: 'Scroll the front window.', target: null }
  }

  const target = matchAxFrame(input.op.query, input.observation.frames)
  if (!target) {
    return { status: 'deny', reason: `I can’t see “${input.op.query}” on this window.`, target: null }
  }

  if (input.mode === 'guide') {
    return { status: 'point_only', reason: `“${target.label}” is here. I only pointed.`, target }
  }

  if (input.op.kind === 'type' && isSecure(target)) {
    return { status: 'deny', reason: 'I never type into a password field.', target }
  }

  if (SEND_LIKE.test(target.label)) {
    return {
      status: 'ask',
      reason: `“${target.label}” can send, delete or submit. Confirm before I press it.`,
      target
    }
  }

  return { status: 'ask', reason: `Press “${target.label}” in ${input.observation.app ?? 'this window'}?`, target }
}
