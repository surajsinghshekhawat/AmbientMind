const HOW =
  /^(?:how(?:\s+(?:do|to|can|should)(?:\s+i)?)?(?:\s+\w+){0,8}|where(?:'?s| is) (?:that|it|the setting)|what do i (?:do|need(?: to do)?)|and then)\b/i

const SCREEN_OFF = /read the screen|screen reading|settings\s*→\s*capture|settings\s*->\s*capture/i

const SCREEN_HOWTO =
  'Open Settings, go to Capture, and turn on Read the screen. If macOS asks, allow Accessibility and Screen Recording for AmbientMind. Then ask me again what’s on the screen.'

/** True when the user is asking about the previous reply, not starting a new topic. */
export function isFollowUpAsk(text: string): boolean {
  return HOW.test(text.trim())
}

/**
 * Answers a follow-up from the last spoken reply. Null means this is a new
 * ask and should go through the normal router.
 */
export function followUpReply(heard: string, lastReply: string): string | null {
  const ask = heard.trim()
  const last = lastReply.trim()
  if (!ask || !last) return null
  if (!isFollowUpAsk(ask)) return null
  if (SCREEN_OFF.test(last)) return SCREEN_HOWTO
  return null
}
