import { helperReady, helperRequest } from '../native/helper'

/** Speaks a short reply with the Mac's on-device voice. No-op if the helper cannot. */
export async function speakReply(text: string): Promise<void> {
  const clipped = text.replace(/\s+/g, ' ').trim().slice(0, 280)
  if (!clipped || !helperReady()) return
  try {
    await helperRequest('speech.say', { text: clipped }, { timeoutMs: 30_000 })
  } catch (err) {
    console.warn('[speech] say failed:', (err as Error).message)
  }
}
