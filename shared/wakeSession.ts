import { isWakeClose, parseWakeUtterance } from './wakeWord'

export type WakePhase = 'idle' | 'open'

export interface WakeSession {
  phase: WakePhase
}

export type WakeAction =
  | { type: 'ignore' }
  | { type: 'listen'; heard: string }
  | { type: 'run'; command: string }
  | { type: 'dismiss' }

export const IDLE_WAKE: WakeSession = { phase: 'idle' }
export const OPEN_WAKE: WakeSession = { phase: 'open' }

/**
 * One finished utterance, or a live partial, against the wake session.
 * Background speech never opens the notch. After the phrase, the conversation
 * stays open until a close phrase or an explicit dismiss. Silence keeps
 * listening so a follow-up can continue the last reply.
 */
export function advanceWake(
  session: WakeSession,
  heard: string,
  options: { final: boolean }
): { session: WakeSession; action: WakeAction } {
  const text = heard.trim()
  if (session.phase === 'open') {
    if (!text) {
      return { session, action: { type: 'listen', heard: '' } }
    }
    if (isWakeClose(text)) {
      return options.final
        ? { session: IDLE_WAKE, action: { type: 'dismiss' } }
        : { session, action: { type: 'listen', heard: text } }
    }
    const again = parseWakeUtterance(text)
    if (again.matched && !again.command) {
      return { session, action: { type: 'listen', heard: '' } }
    }
    const command = again.matched ? again.command : text
    if (!options.final) return { session, action: { type: 'listen', heard: command } }
    return { session: OPEN_WAKE, action: { type: 'run', command } }
  }

  const parsed = parseWakeUtterance(text)
  if (!parsed.matched) return { session, action: { type: 'ignore' } }
  if (!options.final) {
    return { session: OPEN_WAKE, action: { type: 'listen', heard: parsed.command } }
  }
  if (!parsed.command) {
    return { session: OPEN_WAKE, action: { type: 'listen', heard: '' } }
  }
  return { session: OPEN_WAKE, action: { type: 'run', command: parsed.command } }
}
