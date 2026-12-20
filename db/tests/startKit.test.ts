import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, test } from 'node:test'
import { approve, setOpener, submit } from '../../electron/services/actions'
import { closeSessionForTask, hideSession } from '../../electron/services/session'
import { addTask, setStatus } from '../../electron/services/taskStore'
import { createWorkspace, getWorkspace, listOpenWorkspaces } from '../../electron/services/workspaceStore'
import { freshStore } from './helpers'

afterEach(() => {
  hideSession()
  setOpener(null)
})

test('creating a file never overwrites one that is already there', async () => {
  const db = freshStore()
  const folder = join(process.env.AM_TEST_USERDATA ?? '', 'kit')
  mkdirSync(folder, { recursive: true })
  const original = join(folder, 'checklist.md')
  writeFileSync(original, 'keep me')
  const workspace = createWorkspace({ title: 'DBMS assignment', folder })
  const proposed = await submit({
    kind: 'create_file',
    payload: { path: join(folder, 'checklist.md'), content: '# Checklist\n\n- [ ] Read the brief\n', workspaceId: workspace.id },
    reason: 'Start kit'
  })
  assert.equal(proposed.status, 'proposed')
  assert.equal(readFileSync(original, 'utf8'), 'keep me')
  const done = await approve(proposed.id)
  assert.equal(done?.status, 'done')
  assert.equal(readFileSync(original, 'utf8'), 'keep me')
  assert.equal(existsSync(join(folder, 'checklist-2.md')), true)
  assert.match(readFileSync(join(folder, 'checklist-2.md'), 'utf8'), /Read the brief/)
  assert.ok(db)
})

test('compose_email is ask-tier and opens nothing until approved', async () => {
  freshStore()
  const opened: string[] = []
  setOpener({
    openPath: async () => '',
    openExternal: async (url) => {
      opened.push(url)
    }
  })
  const result = await submit({
    kind: 'compose_email',
    payload: {
      to: 'tutor@college.edu',
      subject: 'Question about DBMS',
      body: 'Could you clarify the brief?',
      url: 'https://mail.google.com/mail/?view=cm&fs=1&to=tutor%40college.edu'
    },
    reason: 'Follow up'
  })
  assert.equal(result.status, 'proposed')
  assert.deepEqual(opened, [])
  const done = await approve(result.id)
  assert.equal(done?.status, 'done')
  assert.equal(opened.length, 1)
  assert.match(opened[0] ?? '', /^https:\/\/mail\.google\.com\//)
})

test('marking the parent task done closes the session', () => {
  freshStore()
  const task = addTask({ title: 'DBMS assignment' })
  const workspace = createWorkspace({ title: task.title, taskId: task.id })
  assert.equal(listOpenWorkspaces().length, 1)
  setStatus(task.id, 'done')
  assert.equal(closeSessionForTask(task.id), true)
  assert.equal(listOpenWorkspaces().length, 0)
  assert.equal(getWorkspace(workspace.id)?.status, 'closed')
})
