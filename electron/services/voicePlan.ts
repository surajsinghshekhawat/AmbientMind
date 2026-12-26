import { z } from 'zod'
import { formatPromptTime } from '@shared/promptTime'
import type { ChatTurn, Task } from '@shared/types'
import { buildVoiceSystem, VOICE_ACTIONS, VOICE_SCHEMA, type VoiceAction } from '../../prompts/voiceUnderstand'
import { generate } from './ai'

const RawPlan = z.object({
  action: z.enum(VOICE_ACTIONS),
  target: z.string().nullish(),
  when: z.string().nullish(),
  reply: z.string().nullish()
})

export interface VoicePlan {
  action: VoiceAction
  target: string | null
  when: string | null
  reply: string
}

export interface VoiceUnderstandContext {
  message: string
  history: ChatTurn[]
  userName: string
  tasks: Task[]
  now?: Date
  aboutMe?: string
}

const FALLBACK = "I didn't catch that. Say it another way?"

/** After a spoken correction, the last request is the one to carry out. */
export function spokenFocus(message: string): string {
  const match = message.match(/\b(?:okay|ok|wait|actually)\b[,.]?\s+(.+)$/i)
  const tail = match?.[1]?.trim()
  return tail && tail.length > 2 ? tail : message
}

function digestTasks(tasks: Task[]): string {
  const open = tasks.filter((task) => task.status === 'pending' || task.status === 'snoozed').slice(0, 25)
  if (open.length === 0) return '(none)'
  return open.map((task) => `- ${task.title}`).join('\n')
}

function digestHistory(history: ChatTurn[], userName: string): string {
  if (history.length === 0) return '(none)'
  return history
    .slice(-8)
    .map((turn) => `${turn.role === 'user' ? userName : 'You'}: ${turn.content}`)
    .join('\n')
}

/** Asks the model what a spoken line meant. Free of the database so tests can drive it. */
export async function planVoice(context: VoiceUnderstandContext): Promise<VoicePlan> {
  const now = context.now ?? new Date()
  const system = buildVoiceSystem({
    userName: context.userName,
    currentTime: formatPromptTime(now),
    taskDigest: digestTasks(context.tasks),
    history: digestHistory(context.history, context.userName),
    aboutMe: context.aboutMe?.trim() || '(nothing saved yet)'
  })
  try {
    const { content } = await generate({
      purpose: 'chat',
      system,
      user: spokenFocus(context.message),
      schema: VOICE_SCHEMA,
      maxTokens: 280
    })
    const parsed = RawPlan.safeParse(JSON.parse(content))
    if (!parsed.success) return { action: 'reply', target: null, when: null, reply: FALLBACK }
    return {
      action: parsed.data.action,
      target: parsed.data.target?.trim() || null,
      when: parsed.data.when?.trim() || null,
      reply: parsed.data.reply?.trim() || FALLBACK
    }
  } catch {
    return { action: 'reply', target: null, when: null, reply: FALLBACK }
  }
}
