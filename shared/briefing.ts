import { findClashes } from './clash'
import type { Task } from './types'

export interface BriefingLine {
  title: string
  when: string | null
}

export interface DailyBriefing {
  /** Local calendar day this was built for. */
  dateLabel: string
  dueToday: BriefingLine[]
  suggestions: BriefingLine[]
  clash: string | null
  /** Study-mode close. Never offers to finish the work. */
  close: string
  empty: boolean
}

const CLOSE = "I can help you start. I won't complete the work."

function sameLocalDay(iso: string, now: Date): boolean {
  const when = new Date(iso)
  return (
    when.getFullYear() === now.getFullYear() &&
    when.getMonth() === now.getMonth() &&
    when.getDate() === now.getDate()
  )
}

function timeLabel(iso: string | null): string | null {
  if (!iso) return null
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).replace(':00', '')
}

function asLine(task: Task): BriefingLine {
  return { title: task.title, when: timeLabel(task.deadline) }
}

/**
 * Local, deterministic. Due today, new suggestions, and at most one clash.
 * Built from the list already on this Mac — no model, no network.
 */
export function buildBriefing(tasks: Task[], now = Date.now()): DailyBriefing {
  const date = new Date(now)
  const dateLabel = date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })

  const dayEnd = new Date(date)
  dayEnd.setHours(23, 59, 59, 999)
  const dueToday = tasks
    .filter((task) => task.status === 'pending' && task.deadline)
    .filter((task) => Date.parse(task.deadline!) <= dayEnd.getTime())
    .sort((a, b) => Date.parse(a.deadline!) - Date.parse(b.deadline!))
    .slice(0, 8)
    .map(asLine)

  const suggestions = tasks
    .filter((task) => task.status === 'suggested')
    .filter((task) => sameLocalDay(task.createdAt, date))
    .map(asLine)

  const clash = findClashes(tasks, { now })[0]?.explanation ?? null
  const empty = dueToday.length === 0 && suggestions.length === 0 && !clash

  return { dateLabel, dueToday, suggestions, clash, close: CLOSE, empty }
}

export function formatBriefing(briefing: DailyBriefing): string {
  if (briefing.empty) {
    return `Nothing due today, ${briefing.dateLabel}. ${briefing.close}`
  }
  const parts = [`${briefing.dateLabel}.`]
  if (briefing.dueToday.length > 0) {
    parts.push(
      `Due today: ${briefing.dueToday
        .map((line) => (line.when ? `“${line.title}” at ${line.when}` : `“${line.title}”`))
        .join('; ')}.`
    )
  }
  if (briefing.suggestions.length > 0) {
    parts.push(
      `New suggestions: ${briefing.suggestions.map((line) => `“${line.title}”`).join('; ')}.`
    )
  }
  if (briefing.clash) parts.push(briefing.clash)
  parts.push(briefing.close)
  return parts.join(' ')
}

const BRIEFING_ASK =
  /^(?:brief(?:ing)?(?: me)?(?: please)?|what'?s (?:due )?today|today'?s (?:brief|plan|list)|what do i (?:have|need) today)\.?$/i

export function parseBriefingQuery(message: string): boolean {
  return BRIEFING_ASK.test(message.trim())
}
