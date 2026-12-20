import type { ActionPreview, ActionRequest } from '@shared/actions'
import { parseBriefingQuery, formatBriefing, buildBriefing } from '@shared/briefing'
import { describeDecisions } from '@shared/decisions'
import type { ChatReply, ChatTurn } from '@shared/types'
import { parseUndoQuery, submit, undoLast } from './actions'
import { planChat, type ResolvedAction } from './chatPlan'
import { recallDecisions } from './decisionStore'
import { helpToChatReply, startFromQuery } from './session'
import { listActive } from './taskStore'
import { parseHelpQuery } from '@shared/session'

/**
 * What the user already settled about whatever they just asked about.
 *
 * Keyed off the message rather than dumping the whole log: a small model given
 * every past decision would start treating them as a to-do list. Empty when
 * nothing matches, so the prompt does not grow for ordinary questions.
 */
function digestDecisions(message: string): string {
  const lines = describeDecisions(recallDecisions(message, 4))
  if (lines.length === 0) return ''
  return `\nAlready decided about this:\n${lines.join('\n')}\n`
}

function toRequest(action: Exclude<ResolvedAction, { kind: 'failed' }>): ActionRequest {
  const reason = 'Asked in chat'
  switch (action.kind) {
    case 'add':
      return { kind: 'task_add', payload: { title: action.title, deadline: action.deadline, priority: action.priority }, reason }
    case 'update':
      return {
        kind: 'task_update',
        payload: { taskId: action.task.id, title: action.task.title, patch: action.patch },
        reason
      }
    case 'done':
      return {
        kind: 'task_done',
        payload: { taskId: action.task.id, title: action.task.title, source: action.task.source },
        reason
      }
    case 'reopen':
      return { kind: 'task_reopen', payload: { taskId: action.task.id, title: action.task.title }, reason }
    case 'delete':
      return {
        kind: 'task_delete',
        payload: { taskId: action.task.id, title: action.task.title, source: action.task.source },
        reason
      }
    case 'snooze':
      return {
        kind: 'task_snooze',
        payload: { taskId: action.task.id, title: action.task.title, source: action.task.source, until: action.until },
        reason
      }
    case 'repeat':
      return {
        kind: 'task_repeat',
        payload: { title: action.title, weekdays: action.weekdays, time: action.time, priority: action.priority },
        reason
      }
    case 'open_url':
      return { kind: 'open_url', payload: { url: action.url }, reason }
    case 'open_path':
      return { kind: 'open_path', payload: { path: action.path }, reason }
  }
}

/** Carries out one change through the action registry. Auto kinds run; Ask kinds wait. */
export async function perform(
  action: ResolvedAction
): Promise<{ said: string; changed: boolean; pending?: ActionPreview }> {
  if (action.kind === 'failed') return { said: action.reason, changed: false }
  const result = await submit(toRequest(action))
  if (result.status === 'proposed') return { said: result.said, changed: false, pending: result.preview }
  return { said: result.said, changed: result.status === 'done' }
}

export interface ChatOptions {
  userName?: string
  aboutMe?: string
  rules?: { title: string; weekdays: number[]; time: string; enabled: boolean }[]
  signal?: AbortSignal
}

export async function runChat(message: string, history: ChatTurn[], options: ChatOptions = {}): Promise<ChatReply> {
  if (parseUndoQuery(message)) {
    const result = await undoLast()
    return { reply: result.said, actions: result.preview ? [result.said] : [], changed: Boolean(result.preview) }
  }
  if (parseBriefingQuery(message)) {
    const text = formatBriefing(buildBriefing(listActive()))
    return { reply: text, actions: [], changed: false }
  }
  if (parseHelpQuery(message)) {
    return helpToChatReply(await startFromQuery(message, listActive()))
  }

  const plan = await planChat({
    message,
    history,
    userName: options.userName ?? 'the user',
    ...(options.aboutMe ? { aboutMe: options.aboutMe } : {}),
    tasks: listActive(),
    rules: options.rules ?? [],
    decisionDigest: digestDecisions(message),
    ...(options.signal ? { signal: options.signal } : {})
  })

  if (plan.actions.length === 0) {
    return { reply: plan.reply || "Sorry, I didn't catch that. Could you say it another way?", actions: [], changed: false }
  }

  // Said from what really happened, not from what the model hoped would. The
  // window lists the changes; the reply carries only what went wrong.
  const problems: string[] = []
  const performed: string[] = []
  const pending: ActionPreview[] = []
  for (const action of plan.actions) {
    const result = await perform(action)
    if (result.pending) pending.push(result.pending)
    else if (result.changed) performed.push(result.said)
    else problems.push(result.said)
  }
  return {
    reply: problems.join(' '),
    actions: [...performed, ...pending.map((item) => item.preview + '. Confirm in the overlay.')],
    changed: performed.length > 0,
    ...(pending.length > 0 ? { pending } : {})
  }
}
