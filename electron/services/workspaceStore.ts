import { randomUUID } from 'node:crypto'
import type {
  PlanStep,
  PlanStepStatus,
  TruthLine,
  Workspace,
  WorkspaceItem,
  WorkspaceItemKind,
  WorkspaceKind
} from '@shared/session'
import { getTaskStore } from './taskStore'

interface WorkspaceRow {
  id: string
  title: string
  kind: WorkspaceKind
  task_id: string | null
  folder: string | null
  status: 'open' | 'closed'
  summary: string
  created_at: string
  updated_at: string
}

interface ItemRow {
  id: string
  workspace_id: string
  kind: WorkspaceItemKind
  source_ref: string | null
  title: string
  snippet: string
  body: string
  added_by: 'auto' | 'user'
  removed: number
  created_at: string
}

interface StepRow {
  id: string
  workspace_id: string
  title: string
  estimate_min: number
  depends_on: string
  due: string | null
  status: PlanStepStatus
  task_id: string | null
  calendar_event_id: string | null
  block_start: string | null
  block_end: string | null
  sort_order: number
  created_at: string
}

function parseSummary(raw: string): TruthLine[] {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (line): line is TruthLine =>
        !!line &&
        typeof line === 'object' &&
        typeof (line as TruthLine).text === 'string' &&
        typeof (line as TruthLine).quote === 'string' &&
        typeof (line as TruthLine).source === 'string'
    )
  } catch {
    return []
  }
}

function parseDepends(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

function toWorkspace(row: WorkspaceRow): Workspace {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    taskId: row.task_id,
    folder: row.folder,
    status: row.status,
    summary: parseSummary(row.summary),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function toItem(row: ItemRow): WorkspaceItem {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    kind: row.kind,
    sourceRef: row.source_ref,
    title: row.title,
    snippet: row.snippet,
    body: row.body,
    addedBy: row.added_by,
    removed: row.removed === 1,
    createdAt: row.created_at
  }
}

function toStep(row: StepRow): PlanStep {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    title: row.title,
    estimateMin: row.estimate_min,
    dependsOn: parseDepends(row.depends_on),
    due: row.due,
    status: row.status,
    taskId: row.task_id,
    calendarEventId: row.calendar_event_id,
    blockStart: row.block_start,
    blockEnd: row.block_end,
    sortOrder: row.sort_order,
    createdAt: row.created_at
  }
}

export function createWorkspace(input: {
  title: string
  kind?: WorkspaceKind
  taskId?: string | null
  folder?: string | null
}): Workspace {
  const now = new Date().toISOString()
  const row: WorkspaceRow = {
    id: randomUUID(),
    title: input.title.trim(),
    kind: input.kind ?? 'assignment',
    task_id: input.taskId ?? null,
    folder: input.folder ?? null,
    status: 'open',
    summary: '[]',
    created_at: now,
    updated_at: now
  }
  getTaskStore()
    .prepare(
      `INSERT INTO workspaces (id, title, kind, task_id, folder, status, summary, created_at, updated_at)
       VALUES (@id, @title, @kind, @task_id, @folder, @status, @summary, @created_at, @updated_at)`
    )
    .run(row)
  if (row.task_id) {
    getTaskStore().prepare(`UPDATE tasks SET workspace_id = ? WHERE id = ?`).run(row.id, row.task_id)
  }
  return toWorkspace(row)
}

export function getWorkspace(id: string): Workspace | null {
  const row = getTaskStore()
    .prepare<[string], WorkspaceRow>(`SELECT * FROM workspaces WHERE id = ?`)
    .get(id)
  return row ? toWorkspace(row) : null
}

export function workspaceForTask(taskId: string): Workspace | null {
  const row = getTaskStore()
    .prepare<[string], WorkspaceRow>(
      `SELECT * FROM workspaces WHERE task_id = ? AND status = 'open' ORDER BY updated_at DESC LIMIT 1`
    )
    .get(taskId)
  return row ? toWorkspace(row) : null
}

export function listOpenWorkspaces(): Workspace[] {
  return getTaskStore()
    .prepare<[], WorkspaceRow>(`SELECT * FROM workspaces WHERE status = 'open' ORDER BY updated_at DESC`)
    .all()
    .map(toWorkspace)
}

export function touchWorkspace(id: string): void {
  getTaskStore().prepare(`UPDATE workspaces SET updated_at = ? WHERE id = ?`).run(new Date().toISOString(), id)
}

export function setWorkspaceSummary(id: string, lines: TruthLine[]): void {
  getTaskStore()
    .prepare(`UPDATE workspaces SET summary = ?, updated_at = ? WHERE id = ?`)
    .run(JSON.stringify(lines), new Date().toISOString(), id)
}

export function closeWorkspace(id: string): void {
  getTaskStore()
    .prepare(`UPDATE workspaces SET status = 'closed', updated_at = ? WHERE id = ?`)
    .run(new Date().toISOString(), id)
}

/** Parent task done closes Help. Child subtasks from Accept do not match `task_id`. */
export function closeOpenWorkspaceForTask(taskId: string): string | null {
  const workspace = workspaceForTask(taskId)
  if (!workspace) return null
  closeWorkspace(workspace.id)
  return workspace.id
}

export function setWorkspaceFolder(id: string, folder: string | null): void {
  getTaskStore()
    .prepare(`UPDATE workspaces SET folder = ?, updated_at = ? WHERE id = ?`)
    .run(folder, new Date().toISOString(), id)
}

export function addWorkspaceItem(input: {
  workspaceId: string
  kind: WorkspaceItemKind
  sourceRef?: string | null
  title: string
  snippet?: string
  body?: string
  addedBy?: 'auto' | 'user'
}): WorkspaceItem {
  const row: ItemRow = {
    id: randomUUID(),
    workspace_id: input.workspaceId,
    kind: input.kind,
    source_ref: input.sourceRef ?? null,
    title: input.title.trim(),
    snippet: (input.snippet ?? '').slice(0, 280),
    body: input.body ?? '',
    added_by: input.addedBy ?? 'user',
    removed: 0,
    created_at: new Date().toISOString()
  }
  getTaskStore()
    .prepare(
      `INSERT INTO workspace_items (id, workspace_id, kind, source_ref, title, snippet, body, added_by, removed, created_at)
       VALUES (@id, @workspace_id, @kind, @source_ref, @title, @snippet, @body, @added_by, @removed, @created_at)`
    )
    .run(row)
  touchWorkspace(input.workspaceId)
  return toItem(row)
}

export function listWorkspaceItems(workspaceId: string, includeRemoved = false): WorkspaceItem[] {
  const sql = includeRemoved
    ? `SELECT * FROM workspace_items WHERE workspace_id = ? ORDER BY created_at`
    : `SELECT * FROM workspace_items WHERE workspace_id = ? AND removed = 0 ORDER BY created_at`
  return getTaskStore().prepare<[string], ItemRow>(sql).all(workspaceId).map(toItem)
}

export function knownSourceRefs(workspaceId: string): Set<string> {
  return new Set(
    getTaskStore()
      .prepare<[string], { source_ref: string }>(
        `SELECT source_ref FROM workspace_items WHERE workspace_id = ? AND source_ref IS NOT NULL`
      )
      .all(workspaceId)
      .map((row) => row.source_ref)
  )
}

export function setItemRemoved(id: string, removed: boolean): void {
  const row = getTaskStore()
    .prepare<[string], ItemRow>(`SELECT * FROM workspace_items WHERE id = ?`)
    .get(id)
  if (!row) return
  getTaskStore().prepare(`UPDATE workspace_items SET removed = ? WHERE id = ?`).run(removed ? 1 : 0, id)
  touchWorkspace(row.workspace_id)
}

export function replacePlanSteps(workspaceId: string, steps: Omit<PlanStep, 'workspaceId' | 'createdAt'>[]): PlanStep[] {
  const db = getTaskStore()
  const now = new Date().toISOString()
  db.transaction(() => {
    db.prepare(`DELETE FROM plan_steps WHERE workspace_id = ? AND status = 'proposed'`).run(workspaceId)
    const insert = db.prepare(
      `INSERT INTO plan_steps (id, workspace_id, title, estimate_min, depends_on, due, status, task_id, calendar_event_id, block_start, block_end, sort_order, created_at)
       VALUES (@id, @workspace_id, @title, @estimate_min, @depends_on, @due, @status, @task_id, @calendar_event_id, @block_start, @block_end, @sort_order, @created_at)`
    )
    steps.forEach((step, index) => {
      insert.run({
        id: step.id,
        workspace_id: workspaceId,
        title: step.title,
        estimate_min: step.estimateMin,
        depends_on: JSON.stringify(step.dependsOn),
        due: step.due,
        status: step.status,
        task_id: step.taskId,
        calendar_event_id: step.calendarEventId,
        block_start: step.blockStart,
        block_end: step.blockEnd,
        sort_order: step.sortOrder ?? index,
        created_at: now
      })
    })
  })()
  touchWorkspace(workspaceId)
  return listPlanSteps(workspaceId)
}

export function listPlanSteps(workspaceId: string): PlanStep[] {
  return getTaskStore()
    .prepare<[string], StepRow>(`SELECT * FROM plan_steps WHERE workspace_id = ? ORDER BY sort_order, created_at`)
    .all(workspaceId)
    .map(toStep)
}

export function markStepAccepted(id: string, patch: { taskId?: string | null; calendarEventId?: string | null }): void {
  getTaskStore()
    .prepare(`UPDATE plan_steps SET status = 'accepted', task_id = COALESCE(?, task_id), calendar_event_id = COALESCE(?, calendar_event_id) WHERE id = ?`)
    .run(patch.taskId ?? null, patch.calendarEventId ?? null, id)
}

export function getPlanStep(id: string): PlanStep | null {
  const row = getTaskStore()
    .prepare<[string], StepRow>(`SELECT * FROM plan_steps WHERE id = ?`)
    .get(id)
  return row ? toStep(row) : null
}
