import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { shell as electronShell } from 'electron'
import { describeRule } from '@shared/recurrence'
import {
  KIND_RISK,
  isActionKind,
  parseFilePath,
  parseHttpUrl,
  previewLine,
  type ActionKind,
  type ActionPreview,
  type ActionRequest,
  type ActionStatus,
  type RiskTier
} from '@shared/actions'
import { spokenTime } from './chatPlan'
import { loadConfig } from './config'
import { recordDecision } from './decisionStore'
import { createBlock, removeRule } from './integrations/gcalendarWrite'
import { addRule } from './ruleStore'
import { pathInside, uniquePath } from '@shared/startKit'
import { addTask, deleteTask, getTask, getTaskStore, reopenTask, setStatus, snoozeTask, updateTask } from './taskStore'
import { addWorkspaceItem, closeOpenWorkspaceForTask, getWorkspace, markStepAccepted } from './workspaceStore'

export { parseUndoQuery } from '@shared/actions'

export interface Opener {
  openPath(path: string): Promise<string>
  openExternal(url: string): Promise<void>
}

let opener: Opener | null = null

export function setOpener(next: Opener | null) {
  opener = next
}

function shell(): Opener {
  if (opener) return opener
  return {
    openPath: (path) => electronShell.openPath(path),
    openExternal: (url) => electronShell.openExternal(url)
  }
}

interface ActionRow {
  id: string
  kind: string
  risk_tier: RiskTier
  payload: string
  reason: string
  status: ActionStatus
  undo: string | null
  created_at: string
}

export interface SubmitResult {
  id: string
  status: ActionStatus
  said: string
  preview: ActionPreview
}

function parsePayload(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return {}
  }
}

function toPreview(row: ActionRow): ActionPreview {
  const payload = parsePayload(row.payload)
  return {
    id: row.id,
    kind: isActionKind(row.kind) ? row.kind : 'task_add',
    riskTier: row.risk_tier,
    preview: previewLine(isActionKind(row.kind) ? row.kind : 'task_add', payload),
    reason: row.reason,
    status: row.status
  }
}

function insert(row: Omit<ActionRow, 'created_at' | 'undo'> & { undo?: unknown; created_at?: string }): ActionRow {
  const stored: ActionRow = {
    id: row.id,
    kind: row.kind,
    risk_tier: row.risk_tier,
    payload: row.payload,
    reason: row.reason,
    status: row.status,
    undo: row.undo == null ? null : typeof row.undo === 'string' ? row.undo : JSON.stringify(row.undo),
    created_at: row.created_at ?? new Date().toISOString()
  }
  getTaskStore()
    .prepare(
      `INSERT INTO action_log (id, kind, risk_tier, payload, reason, status, undo, created_at)
       VALUES (@id, @kind, @risk_tier, @payload, @reason, @status, @undo, @created_at)`
    )
    .run(stored)
  return stored
}

function setStatusOf(id: string, status: ActionStatus, undo?: unknown): void {
  if (undo === undefined) {
    getTaskStore().prepare(`UPDATE action_log SET status = ? WHERE id = ?`).run(status, id)
    return
  }
  getTaskStore()
    .prepare(`UPDATE action_log SET status = ?, undo = ? WHERE id = ?`)
    .run(status, JSON.stringify(undo), id)
}

function rowById(id: string): ActionRow | undefined {
  return getTaskStore()
    .prepare<[string], ActionRow>(`SELECT * FROM action_log WHERE id = ?`)
    .get(id)
}

export function getAction(id: string): ActionPreview | null {
  const row = rowById(id)
  return row ? toPreview(row) : null
}

export function listProposed(): ActionPreview[] {
  return getTaskStore()
    .prepare<[], ActionRow>(`SELECT * FROM action_log WHERE status = 'proposed' ORDER BY created_at ASC`)
    .all()
    .map(toPreview)
}

function due(deadline: string | null | undefined): string {
  return deadline ? ` for ${spokenTime(deadline)}` : ''
}

function resolveOpenPath(raw: string): string | null {
  const parsed = parseFilePath(raw) ?? (raw.trim() ? raw.trim() : null)
  if (!parsed) return null
  const expanded = parsed.startsWith('~') ? join(homedir(), parsed.slice(1)) : parsed
  if (/^[a-z][a-z0-9+.-]*:/i.test(expanded) && !/^[a-zA-Z]:[\\/]/.test(expanded)) return null
  return resolve(expanded)
}

async function execute(kind: ActionKind, payload: unknown): Promise<{ said: string; undo?: unknown }> {
  const data = payload as Record<string, unknown>
  switch (kind) {
    case 'task_add': {
      const task = addTask({
        title: String(data.title ?? ''),
        deadline: typeof data.deadline === 'string' ? data.deadline : null,
        priority: (data.priority as 'low' | 'medium' | 'high' | 'urgent') ?? 'medium',
        source: 'chat'
      })
      return { said: `Added "${task.title}"${due(task.deadline)}.`, undo: { taskId: task.id } }
    }
    case 'task_update': {
      const taskId = String(data.taskId ?? '')
      const previous = getTask(taskId)
      const patch = (data.patch ?? {}) as { title?: string; deadline?: string | null; priority?: 'low' | 'medium' | 'high' | 'urgent' }
      updateTask(taskId, patch)
      const title = patch.title ?? String(data.title ?? '')
      const undo = previous
        ? { taskId, previous: { title: previous.title, deadline: previous.deadline, priority: previous.priority } }
        : { taskId }
      if (patch.deadline) return { said: `Moved "${title}" to ${spokenTime(patch.deadline)}.`, undo }
      if (patch.priority) return { said: `"${title}" is now ${patch.priority}.`, undo }
      return { said: `Renamed it to "${title}".`, undo }
    }
    case 'task_done': {
      const taskId = String(data.taskId ?? '')
      const title = String(data.title ?? '')
      const source = String(data.source ?? 'chat')
      setStatus(taskId, 'done')
      recordDecision({ kind: 'completed', title, source })
      closeOpenWorkspaceForTask(taskId)
      return { said: `Marked "${title}" done.`, undo: { taskId } }
    }
    case 'task_reopen': {
      const title = String(data.title ?? '')
      setStatus(String(data.taskId ?? ''), 'pending')
      return { said: `"${title}" is back on your list.` }
    }
    case 'task_delete': {
      const title = String(data.title ?? '')
      const source = String(data.source ?? 'chat')
      const taskId = String(data.taskId ?? '')
      deleteTask(taskId)
      recordDecision({ kind: 'deleted', title, source })
      return { said: `Deleted "${title}".`, undo: { taskId } }
    }
    case 'task_snooze': {
      const title = String(data.title ?? '')
      const until = String(data.until ?? '')
      const source = String(data.source ?? 'chat')
      const taskId = String(data.taskId ?? '')
      snoozeTask(taskId, until)
      recordDecision({
        kind: 'snoozed',
        title,
        source,
        detail: until.slice(0, 16).replace('T', ' ')
      })
      return { said: `Hid "${title}" until ${spokenTime(until)}.`, undo: { taskId } }
    }
    case 'task_repeat': {
      const rule = addRule({
        title: String(data.title ?? ''),
        weekdays: Array.isArray(data.weekdays) ? data.weekdays.map(Number) : [],
        time: String(data.time ?? '09:00'),
        priority: (data.priority as 'low' | 'medium' | 'high' | 'urgent') ?? 'medium',
        leadMinutes: 0,
        enabled: true,
        source: 'explicit'
      })
      return { said: `"${rule.title}" now repeats ${describeRule(rule)}.` }
    }
    case 'open_url': {
      const url = parseHttpUrl(String(data.url ?? ''))
      if (!url) throw new Error('That is not an http or https link.')
      await shell().openExternal(url)
      return { said: `Opened ${new URL(url).hostname}.` }
    }
    case 'open_path': {
      const path = resolveOpenPath(String(data.path ?? ''))
      if (!path) throw new Error('That is not a file or folder I can open.')
      const error = await shell().openPath(path)
      if (error) throw new Error(error)
      return { said: `Opened ${path}.` }
    }
    case 'calendar_block': {
      if (!loadConfig().calendarWriteBack) throw new Error('Calendar write is off in Settings.')
      const title = String(data.title ?? '')
      const start = String(data.start ?? '')
      const durationMin = Number(data.durationMin ?? 60)
      const eventId = await createBlock(title, start, durationMin)
      if (typeof data.stepId === 'string') markStepAccepted(data.stepId, { calendarEventId: eventId })
      return { said: `Blocked time for "${title}".`, undo: { eventId } }
    }
    case 'create_file': {
      const written = writeNewFile(String(data.path ?? ''), String(data.content ?? ''), typeof data.workspaceId === 'string' ? data.workspaceId : null)
      return { said: `Created ${basename(written.path)}.`, undo: written }
    }
    case 'compose_email': {
      const url = parseHttpUrl(String(data.url ?? ''))
      if (!url || new URL(url).hostname !== 'mail.google.com') throw new Error('That is not a Gmail compose link.')
      await shell().openExternal(url)
      return { said: 'Opened a Gmail draft. You send it.' }
    }
    case 'ui_press':
    case 'ui_type':
    case 'ui_scroll':
    case 'open_app': {
      const { executeDriveAction } = await import('./drive')
      return executeDriveAction(kind, data)
    }
  }
}

function writeNewFile(
  requested: string,
  content: string,
  workspaceId: string | null
): { path: string; folder: string } {
  const folder = workspaceId ? getWorkspace(workspaceId)?.folder : null
  if (!folder) throw new Error('Link a folder for this session first.')
  const resolvedFolder = resolve(folder)
  mkdirSync(resolvedFolder, { recursive: true })
  let dest = uniquePath(resolvedFolder, basename(requested) || 'notes.md', existsSync)
  if (!pathInside(resolvedFolder, dest)) throw new Error('Files stay inside the session folder.')
  try {
    writeFileSync(dest, content, { encoding: 'utf8', flag: 'wx' })
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err
    dest = uniquePath(resolvedFolder, basename(requested) || 'notes.md', existsSync)
    writeFileSync(dest, content, { encoding: 'utf8', flag: 'wx' })
  }
  if (workspaceId) {
    addWorkspaceItem({
      workspaceId,
      kind: 'file',
      sourceRef: `file:${dest}`,
      title: basename(dest),
      snippet: dest,
      body: dest,
      addedBy: 'auto'
    })
  }
  return { path: dest, folder: resolvedFolder }
}

function parseUndo(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function isReversible(row: ActionRow): boolean {
  if (row.status !== 'done') return false
  const undo = parseUndo(row.undo)
  if (!undo) return false
  if (
    row.kind === 'task_add' ||
    row.kind === 'task_done' ||
    row.kind === 'task_delete' ||
    row.kind === 'task_snooze' ||
    row.kind === 'task_update'
  ) {
    return typeof undo.taskId === 'string' && undo.taskId.length > 0
  }
  if (row.kind === 'calendar_block') return typeof undo.eventId === 'string' && undo.eventId.length > 0
  if (row.kind === 'create_file') return typeof undo.path === 'string' && undo.path.length > 0
  return false
}

function lastReversibleRow(): ActionRow | undefined {
  return getTaskStore()
    .prepare<[], ActionRow>(
      `SELECT * FROM action_log WHERE status = 'done' AND undo IS NOT NULL ORDER BY created_at DESC LIMIT 40`
    )
    .all()
    .find(isReversible)
}

export function lastReversible(): ActionPreview | null {
  const row = lastReversibleRow()
  return row ? toPreview(row) : null
}

async function playUndo(row: ActionRow): Promise<string> {
  const undo = parseUndo(row.undo) ?? {}
  switch (row.kind) {
    case 'task_add': {
      const task = getTask(String(undo.taskId ?? ''))
      if (task && task.status !== 'deleted') deleteTask(task.id)
      return task ? `Removed “${task.title}”.` : 'That task is already gone.'
    }
    case 'task_done':
    case 'task_delete':
    case 'task_snooze': {
      const task = getTask(String(undo.taskId ?? ''))
      if (task) reopenTask(task.id)
      return task ? `Restored “${task.title}”.` : 'That task is already gone.'
    }
    case 'task_update': {
      const taskId = String(undo.taskId ?? '')
      const previous = undo.previous as { title?: string; deadline?: string | null; priority?: 'low' | 'medium' | 'high' | 'urgent' } | undefined
      if (previous) {
        updateTask(taskId, {
          ...(previous.title !== undefined ? { title: previous.title } : {}),
          ...(previous.deadline !== undefined ? { deadline: previous.deadline } : {}),
          ...(previous.priority !== undefined ? { priority: previous.priority } : {})
        })
      }
      const task = getTask(taskId)
      return task ? `Restored “${task.title}”.` : 'That task is already gone.'
    }
    case 'calendar_block': {
      await removeRule(String(undo.eventId ?? ''))
      return 'Removed that calendar block.'
    }
    case 'create_file': {
      const path = String(undo.path ?? '')
      const folder = typeof undo.folder === 'string' ? undo.folder : null
      if (!path || !folder || !pathInside(resolve(folder), resolve(path))) {
        return 'That file was not in a linked folder, so it was left alone.'
      }
      try {
        if (existsSync(path)) unlinkSync(path)
      } catch (err) {
        throw new Error((err as Error).message)
      }
      return `Deleted ${basename(path)}.`
    }
    default:
      return 'That cannot be undone.'
  }
}

export async function undoLast(): Promise<{ said: string; preview: ActionPreview | null }> {
  const row = lastReversibleRow()
  if (!row) return { said: 'Nothing to undo.', preview: null }
  try {
    const said = await playUndo(row)
    setStatusOf(row.id, 'undone')
    return { said, preview: { ...toPreview(row), status: 'undone' } }
  } catch (err) {
    return { said: (err as Error).message, preview: toPreview(row) }
  }
}


function refuse(request: ActionRequest, said: string): SubmitResult {
  const row = insert({
    id: randomUUID(),
    kind: request.kind,
    risk_tier: isActionKind(request.kind) ? KIND_RISK[request.kind] : 'never',
    payload: JSON.stringify(request.payload),
    reason: request.reason,
    status: 'refused'
  })
  const preview = toPreview(row)
  return { id: row.id, status: 'refused', said, preview }
}

export async function submit(request: ActionRequest): Promise<SubmitResult> {
  if (!isActionKind(request.kind)) {
    return refuse(request, 'I cannot do that.')
  }
  const risk = KIND_RISK[request.kind]
  if (risk === 'never') return refuse(request, 'I cannot do that.')

  if (request.kind === 'open_url' && !parseHttpUrl(request.payload.url)) {
    return refuse(request, 'That is not an http or https link.')
  }
  if (request.kind === 'open_path' && !resolveOpenPath(request.payload.path)) {
    return refuse(request, 'That is not a file or folder I can open.')
  }
  if (request.kind === 'compose_email' && !parseHttpUrl(request.payload.url)) {
    return refuse(request, 'That is not a Gmail compose link.')
  }
  if (request.kind === 'create_file' && !String(request.payload.content ?? '').trim()) {
    return refuse(request, 'There is nothing to write.')
  }

  if (risk === 'ask') {
    const row = insert({
      id: randomUUID(),
      kind: request.kind,
      risk_tier: risk,
      payload: JSON.stringify(request.payload),
      reason: request.reason,
      status: 'proposed'
    })
    const preview = toPreview(row)
    return { id: row.id, status: 'proposed', said: `${preview.preview}. Confirm in the overlay.`, preview }
  }

  const row = insert({
    id: randomUUID(),
    kind: request.kind,
    risk_tier: risk,
    payload: JSON.stringify(request.payload),
    reason: request.reason,
    status: 'approved'
  })
  try {
    const result = await execute(request.kind, request.payload)
    setStatusOf(row.id, 'done', result.undo)
    return { id: row.id, status: 'done', said: result.said, preview: { ...toPreview(row), status: 'done' } }
  } catch (err) {
    setStatusOf(row.id, 'refused')
    return { id: row.id, status: 'refused', said: (err as Error).message, preview: { ...toPreview(row), status: 'refused' } }
  }
}

export async function approve(id: string): Promise<SubmitResult | null> {
  const row = rowById(id)
  if (!row || row.status !== 'proposed' || !isActionKind(row.kind)) return null
  setStatusOf(row.id, 'approved')
  try {
    const result = await execute(row.kind, parsePayload(row.payload))
    setStatusOf(row.id, 'done', result.undo)
    return { id: row.id, status: 'done', said: result.said, preview: { ...toPreview(row), status: 'done' } }
  } catch (err) {
    setStatusOf(row.id, 'refused')
    return { id: row.id, status: 'refused', said: (err as Error).message, preview: { ...toPreview(row), status: 'refused' } }
  }
}

export function refuseProposed(id: string): ActionPreview | null {
  const row = rowById(id)
  if (!row || row.status !== 'proposed') return null
  setStatusOf(row.id, 'refused')
  return { ...toPreview(row), status: 'refused' }
}

/** Esc and overlay-close: proposed actions are dropped, nothing runs. */
export function cancelProposed(): ActionPreview[] {
  const proposed = listProposed()
  if (proposed.length === 0) return []
  getTaskStore()
    .prepare(`UPDATE action_log SET status = 'refused' WHERE status = 'proposed'`)
    .run()
  return proposed.map((item) => ({ ...item, status: 'refused' as const }))
}

