import { stripSpokenFillers } from './spokenFillers'
import type { Task } from './types'
import { isDueToday, urgencyOf } from './urgency'

export type TaskAsk =
  | { kind: 'count' }
  | { kind: 'today-count' }
  | { kind: 'overdue' }
  | { kind: 'today' }
  | { kind: 'list' }

const COUNT = /^(?:how many|what(?:'s| is) the (?:number|count) of)\b.+\btasks?\b/i
const OVERDUE = /\boverdue\b/i
const TODAY =
  /\b(?:left today|due today|tasks? today|today'?s tasks|what do i (?:have|need) today|what'?s due today)\b/i
const LIST =
  /^(?:what(?:'s| are)|which|list|show)(?:\s+\w+){0,6}\s+(?:my\s+)?tasks?\b|^my tasks$|^what(?:'s| is) on my (?:list|plate)$/i

function openTasks(tasks: readonly Task[]): Task[] {
  return tasks.filter((task) => task.status === 'pending' || task.status === 'snoozed')
}

function titles(tasks: readonly Task[]): string {
  return tasks.map((task) => `“${task.title}”`).join(', ')
}

/** Count, overdue, today, and list questions. Answered from the task list, not the model. */
export function matchTaskAsk(text: string): TaskAsk | null {
  const line = stripSpokenFillers(text).replace(/[?.!]+$/g, '').trim()
  if (!line) return null
  if (/\b(?:add|create|remind|remove|delete)\b/i.test(line)) return null

  if (COUNT.test(line) || /^how many tasks?(?: (?:are )?left)?$/i.test(line)) {
    if (/\btoday\b/i.test(line)) return { kind: 'today-count' }
    if (OVERDUE.test(line)) return { kind: 'overdue' }
    return { kind: 'count' }
  }
  if (OVERDUE.test(line) && /\btasks?\b/i.test(line)) return { kind: 'overdue' }
  if (TODAY.test(line)) return { kind: 'today' }
  if (LIST.test(line)) return { kind: 'list' }
  return null
}

export function formatTaskAsk(ask: TaskAsk, tasks: readonly Task[], now = Date.now()): string {
  const open = openTasks(tasks)
  const overdue = open.filter((task) => urgencyOf(task, now) === 'overdue')
  const today = open.filter((task) => isDueToday(task, now))

  if (ask.kind === 'count') {
    if (open.length === 0) return 'You have no open tasks.'
    return open.length === 1 ? 'You have 1 open task.' : `You have ${open.length} open tasks.`
  }
  if (ask.kind === 'today-count') {
    if (today.length === 0) return 'You have no tasks due today.'
    return today.length === 1 ? 'You have 1 task due today.' : `You have ${today.length} tasks due today.`
  }
  if (ask.kind === 'overdue') {
    if (overdue.length === 0) return 'Nothing is overdue.'
    return overdue.length === 1
      ? `1 task is overdue: ${titles(overdue)}.`
      : `${overdue.length} tasks are overdue: ${titles(overdue)}.`
  }
  if (ask.kind === 'today') {
    if (today.length === 0) return 'Nothing is due today.'
    return today.length === 1
      ? `Due today: ${titles(today)}.`
      : `Due today: ${titles(today)}.`
  }
  if (open.length === 0) return 'You have no open tasks.'
  const shown = open.slice(0, 8)
  const extra = open.length - shown.length
  const more = extra > 0 ? ` And ${extra} more.` : ''
  return `Open tasks: ${titles(shown)}.${more}`
}
