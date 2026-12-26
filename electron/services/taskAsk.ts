import { formatTaskAsk, matchTaskAsk } from '@shared/taskAsk'
import type { ChatReply } from '@shared/types'
import { listActive } from './taskStore'

export function tryTaskAsk(text: string, now = Date.now()): ChatReply | null {
  const ask = matchTaskAsk(text)
  if (!ask) return null
  return { reply: formatTaskAsk(ask, listActive(), now), actions: [], changed: false }
}
