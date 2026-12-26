import type { ChatTurn } from '@shared/types'

const MAX_TURNS = 16

let turns: ChatTurn[] = []
let lastAddedTaskId: string | null = null

export function voiceHistory(): ChatTurn[] {
  return turns.slice()
}

export function lastVoiceReply(): string {
  for (let i = turns.length - 1; i >= 0; i--) {
    if (turns[i]?.role === 'assistant') return turns[i]!.content
  }
  return ''
}

export function rememberVoiceTurn(user: string, assistant: string): void {
  const heard = user.trim()
  const reply = assistant.trim()
  if (!heard || !reply) return
  const lastUser = turns.at(-2)
  const lastAssistant = turns.at(-1)
  if (lastUser?.role === 'user' && lastUser.content === heard && lastAssistant?.content === reply) return
  turns = [...turns, { role: 'user' as const, content: heard }, { role: 'assistant' as const, content: reply }].slice(
    -MAX_TURNS
  )
}

export function rememberVoiceTask(id: string): void {
  lastAddedTaskId = id
}

export function lastVoiceTaskId(): string | null {
  return lastAddedTaskId
}

export function clearVoiceMemory(): void {
  turns = []
  lastAddedTaskId = null
}
