import { findEvidence } from './evidence'
import { parseKitQuery } from './startKit'
import { similarity } from './similarity'
import type { Task } from './types'

export type WorkspaceKind = 'assignment' | 'project' | 'exam' | 'application' | 'client' | 'other'
export type WorkspaceStatus = 'open' | 'closed'
export type WorkspaceItemKind = 'task' | 'email' | 'event' | 'file' | 'note'
export type PlanStepStatus = 'proposed' | 'accepted' | 'done'

export interface Workspace {
  id: string
  title: string
  kind: WorkspaceKind
  taskId: string | null
  folder: string | null
  status: WorkspaceStatus
  summary: TruthLine[]
  createdAt: string
  updatedAt: string
}

export interface WorkspaceItem {
  id: string
  workspaceId: string
  kind: WorkspaceItemKind
  sourceRef: string | null
  title: string
  snippet: string
  body: string
  addedBy: 'auto' | 'user'
  removed: boolean
  createdAt: string
}

export interface PlanStep {
  id: string
  workspaceId: string
  title: string
  estimateMin: number
  dependsOn: string[]
  due: string | null
  status: PlanStepStatus
  taskId: string | null
  calendarEventId: string | null
  blockStart: string | null
  blockEnd: string | null
  sortOrder: number
  createdAt: string
}

export interface TruthLine {
  text: string
  quote: string
  source: string
}

export interface SessionView {
  workspace: Workspace
  items: WorkspaceItem[]
  steps: PlanStep[]
  task: { id: string; title: string; deadline: string | null } | null
}

export interface SessionState {
  view: SessionView | null
  choose: TaskChoice[] | null
  open: { id: string; title: string }[]
}

export interface TaskChoice {
  id: string
  title: string
  deadline: string | null
}

export type SessionMatch =
  | { kind: 'none' }
  | { kind: 'one'; task: Task }
  | { kind: 'many'; tasks: Task[] }

const HELP_START =
  /^(?:help me (?:with|on)|help with|start (?:a )?(?:session|working)(?: on| with)?|work on)\s+(.+)$/i
const HELP_RESUME = /^(?:continue|resume|pick up)(?: (?:with|on|the))?\s+(.+)$/i

export function parseHelpQuery(message: string): { intent: 'start' | 'resume' | 'kit'; target: string } | null {
  const kit = parseKitQuery(message)
  if (kit) return { intent: 'kit', target: kit.target }
  const trimmed = message.trim().replace(/[.?!]+$/, '')
  const resume = HELP_RESUME.exec(trimmed)
  if (resume) return { intent: 'resume', target: cleanTarget(resume[1] ?? '') }
  const start = HELP_START.exec(trimmed)
  if (start) return { intent: 'start', target: cleanTarget(start[1] ?? '') }
  if (/^help me\.?$/i.test(trimmed) || /^help$/i.test(trimmed)) return { intent: 'start', target: '' }
  return null
}

function cleanTarget(raw: string): string {
  return raw.replace(/^(?:the|a|an)\s+/i, '').replace(/\s+/g, ' ').trim()
}

/**
 * Two or more matches are never collapsed to a guess. A unique match is
 * enough to start; nothing close enough is none.
 */
export function matchTasks(query: string, tasks: Task[]): SessionMatch {
  const needle = query.trim()
  const pool = tasks.filter((task) => task.status === 'pending' || task.status === 'snoozed' || task.status === 'suggested')
  if (!needle) {
    return pool.length === 1 ? { kind: 'one', task: pool[0]! } : pool.length > 1 ? { kind: 'many', tasks: pool } : { kind: 'none' }
  }
  const hits = pool.filter((task) => taskMatches(needle, task))
  if (hits.length === 0) return { kind: 'none' }
  if (hits.length === 1) return { kind: 'one', task: hits[0]! }
  return { kind: 'many', tasks: hits }
}

export function matchWorkspaces(query: string, sessions: Workspace[]): Workspace[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return sessions.filter((session) => session.status === 'open')
  return sessions.filter((session) => session.status === 'open' && titleMatches(needle, session.title))
}

function taskMatches(query: string, task: Task): boolean {
  return titleMatches(query, task.title)
}

function titleMatches(query: string, title: string): boolean {
  const q = query.toLowerCase()
  const t = title.toLowerCase()
  if (q.length >= 3 && t.includes(q)) return true
  if (t.length >= 3 && q.includes(t)) return true
  return similarity(query, title) >= 0.5
}

export function verifyTruthLines(lines: TruthLine[], items: Pick<WorkspaceItem, 'id' | 'body' | 'title'>[]): TruthLine[] {
  const byId = new Map(items.map((item) => [item.id, item]))
  const kept: TruthLine[] = []
  for (const line of lines) {
    const text = line.text.trim()
    const quote = line.quote.trim()
    if (!text || !quote) continue
    const item = byId.get(line.source)
    if (!item) continue
    const evidence = findEvidence(quote, item.body || item.title, text)
    if (!evidence.verified || !evidence.quote) continue
    kept.push({ text, quote: evidence.quote, source: line.source })
  }
  return kept
}

export interface BusySlot {
  start: number
  end: number
}

export interface DraftStep {
  title: string
  estimateMin: number
  dependsOn: string[]
}

export interface PlacedStep extends DraftStep {
  blockStart: string | null
  blockEnd: string | null
}

const SLOT_MS = 15 * 60_000

export function placeBlocks(
  steps: DraftStep[],
  busy: BusySlot[],
  options: { now: Date; deadline: Date | null; workStart: number; workEnd: number }
): PlacedStep[] {
  const ordered = topo(steps)
  const occupied = busy
    .filter((slot) => slot.end > slot.start)
    .map((slot) => ({ start: slot.start, end: slot.end }))
  const placed: PlacedStep[] = []
  const byTitle = new Map<string, PlacedStep>()

  for (const step of ordered) {
    const minutes = Math.max(15, Math.min(240, Math.round(step.estimateMin || 30)))
    const deps = step.dependsOn
      .map((title) => byTitle.get(title.toLowerCase()))
      .filter((item): item is PlacedStep => !!item)
    const depEnd = deps.reduce((latest, dep) => {
      const at = dep.blockEnd ? Date.parse(dep.blockEnd) : 0
      return Number.isNaN(at) ? latest : Math.max(latest, at)
    }, 0)
    const earliest = Math.max(options.now.getTime(), depEnd)
    const slot = firstFree(earliest, minutes, occupied, options)
    const result: PlacedStep = {
      ...step,
      estimateMin: minutes,
      blockStart: slot ? new Date(slot.start).toISOString() : null,
      blockEnd: slot ? new Date(slot.end).toISOString() : null
    }
    if (slot) occupied.push(slot)
    placed.push(result)
    byTitle.set(step.title.toLowerCase(), result)
  }
  return placed
}

function topo(steps: DraftStep[]): DraftStep[] {
  const remaining = [...steps]
  const done = new Set<string>()
  const out: DraftStep[] = []
  while (remaining.length > 0) {
    const index = remaining.findIndex((step) => step.dependsOn.every((title) => done.has(title.toLowerCase()) || !steps.some((other) => other.title.toLowerCase() === title.toLowerCase())))
    const next = index >= 0 ? remaining.splice(index, 1)[0] : remaining.shift()
    if (!next) break
    out.push(next)
    done.add(next.title.toLowerCase())
  }
  return out
}

function firstFree(
  earliest: number,
  minutes: number,
  busy: BusySlot[],
  options: { deadline: Date | null; workStart: number; workEnd: number }
): BusySlot | null {
  const duration = minutes * 60_000
  const limit = options.deadline ? options.deadline.getTime() : earliest + 14 * 86_400_000
  let cursor = ceilSlot(earliest)
  while (cursor + duration <= limit) {
    const window = workWindow(cursor, options.workStart, options.workEnd)
    if (!window || cursor < window.start) {
      cursor = window ? window.start : startOfDay(cursor) + 86_400_000 + options.workStart * 3_600_000
      continue
    }
    if (cursor + duration > window.end) {
      cursor = startOfDay(cursor) + 86_400_000 + options.workStart * 3_600_000
      continue
    }
    const end = cursor + duration
    const clash = busy.some((slot) => cursor < slot.end && end > slot.start)
    if (!clash) return { start: cursor, end }
    const blocker = busy.filter((slot) => cursor < slot.end && end > slot.start).sort((a, b) => a.end - b.end)[0]
    cursor = ceilSlot(blocker?.end ?? cursor + SLOT_MS)
  }
  return null
}

function workWindow(at: number, startHour: number, endHour: number): BusySlot | null {
  const start = startOfDay(at) + startHour * 3_600_000
  const end = startOfDay(at) + endHour * 3_600_000
  if (end <= start) return null
  const day = new Date(at).getDay()
  if (day === 0 || day === 6) return null
  return { start, end }
}

function startOfDay(at: number): number {
  const date = new Date(at)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

function ceilSlot(at: number): number {
  const start = startOfDay(at)
  const elapsed = at - start
  return start + Math.ceil(elapsed / SLOT_MS) * SLOT_MS
}

export function formatBlock(startIso: string, durationMin: number): string {
  const start = new Date(startIso)
  const end = new Date(start.getTime() + durationMin * 60_000)
  const day = start.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
  const time = (date: Date) => date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).replace(':00', '')
  return `${day}, ${time(start)}–${time(end)}`
}
