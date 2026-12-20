import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { listProposed } from '../../electron/services/actions'
import { acceptPlan, hideSession, startFromQuery } from '../../electron/services/session'
import { addTask, listActive } from '../../electron/services/taskStore'
import {
  addWorkspaceItem,
  createWorkspace,
  listOpenWorkspaces,
  listPlanSteps,
  listWorkspaceItems,
  replacePlanSteps,
  setItemRemoved
} from '../../electron/services/workspaceStore'
import { freshStore } from './helpers'

afterEach(() => hideSession())

test('a fresh database has workspaces, items and plan steps', () => {
  const db = freshStore()
  const names = db
    .prepare<[], { name: string }>(`SELECT name FROM sqlite_master WHERE type = 'table'`)
    .all()
    .map((row) => row.name)
  assert.ok(names.includes('workspaces'))
  assert.ok(names.includes('workspace_items'))
  assert.ok(names.includes('plan_steps'))
  const kinds = db.prepare(`PRAGMA table_info(action_log)`).all() as { name: string }[]
  assert.ok(kinds.some((column) => column.name === 'kind'))
})

test('store round-trips a workspace, pack items and proposed steps', () => {
  freshStore()
  const task = addTask({ title: 'DBMS assignment', evidence: 'The DBMS assignment is due Friday 5pm.' })
  const workspace = createWorkspace({ title: task.title, taskId: task.id })
  assert.equal(workspace.taskId, task.id)
  assert.equal(listOpenWorkspaces()[0]?.id, workspace.id)

  const item = addWorkspaceItem({
    workspaceId: workspace.id,
    kind: 'note',
    title: 'Rubric',
    snippet: 'Submit a schema diagram',
    body: 'Submit a schema diagram and a short report.',
    addedBy: 'user'
  })
  assert.equal(listWorkspaceItems(workspace.id).length, 1)
  setItemRemoved(item.id, true)
  assert.equal(listWorkspaceItems(workspace.id).length, 0)

  replacePlanSteps(workspace.id, [
    {
      id: 'step-1',
      title: 'Read the brief',
      estimateMin: 30,
      dependsOn: [],
      due: null,
      status: 'proposed',
      taskId: null,
      calendarEventId: null,
      blockStart: new Date(2026, 11, 16, 10, 0).toISOString(),
      blockEnd: new Date(2026, 11, 16, 10, 30).toISOString(),
      sortOrder: 0
    }
  ])
  assert.equal(listPlanSteps(workspace.id)[0]?.title, 'Read the brief')
})

test('help me with X asks which task when two titles match', async () => {
  freshStore()
  addTask({ title: 'DBMS assignment' })
  addTask({ title: 'DBMS lab' })
  const result = await startFromQuery('help me with DBMS')
  assert.equal(result.kind, 'choose')
  if (result.kind !== 'choose') return
  assert.equal(result.prompt, 'Which one?')
  assert.deepEqual(
    result.options.map((option) => option.title).sort(),
    ['DBMS assignment', 'DBMS lab']
  )
  assert.equal(listOpenWorkspaces().length, 0)
})

test('Accept writes subtasks now and only proposes calendar blocks', async () => {
  freshStore()
  const task = addTask({ title: 'DBMS assignment' })
  const workspace = createWorkspace({ title: task.title, taskId: task.id })
  replacePlanSteps(workspace.id, [
    {
      id: 'step-1',
      title: 'Read the brief',
      estimateMin: 30,
      dependsOn: [],
      due: null,
      status: 'proposed',
      taskId: null,
      calendarEventId: null,
      blockStart: new Date(2026, 11, 16, 10, 0).toISOString(),
      blockEnd: new Date(2026, 11, 16, 10, 30).toISOString(),
      sortOrder: 0
    }
  ])
  const result = await acceptPlan(workspace.id)
  assert.equal(result.pending, 1)
  assert.ok(listActive().some((item) => item.title === 'DBMS assignment: Read the brief'))
  assert.equal(listPlanSteps(workspace.id)[0]?.status, 'accepted')
  const proposed = listProposed()
  assert.equal(proposed.length, 1)
  assert.equal(proposed[0]?.kind, 'calendar_block')
})
