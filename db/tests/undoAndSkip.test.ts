import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, test } from 'node:test'
import { lastReversible, submit, undoLast } from '../../electron/services/actions'
import { addCourse, listCourses, removeCourse } from '../../electron/services/courseStore'
import { EMBEDDING_DIM } from '../../electron/services/vectorStore'
import { indexFolder, setFileEmbedder, setPdfReader } from '../../electron/services/fileIndex'
import { listSkips, recordSkip } from '../../electron/services/skipStore'
import { getTask, listActive } from '../../electron/services/taskStore'
import { freshStore } from './helpers'

afterEach(() => {
  setPdfReader(null)
  setFileEmbedder(null)
})

test('undo last removes a task added through Do', async () => {
  freshStore()
  const result = await submit({
    kind: 'task_add',
    payload: { title: 'Call mum', deadline: null, priority: 'medium' },
    reason: 'Asked in chat'
  })
  assert.equal(result.status, 'done')
  assert.equal(listActive().length, 1)
  assert.equal(lastReversible()?.kind, 'task_add')
  const undone = await undoLast()
  assert.match(undone.said, /Removed/)
  assert.equal(undone.preview?.status, 'undone')
  assert.equal(listActive().length, 0)
  const second = await undoLast()
  assert.equal(second.said, 'Nothing to undo.')
})

test('undo last restores a completed task', async () => {
  freshStore()
  const added = await submit({
    kind: 'task_add',
    payload: { title: 'Lab report', deadline: null, priority: 'medium' },
    reason: 'Asked in chat'
  })
  const task = listActive()[0]!
  await submit({
    kind: 'task_done',
    payload: { taskId: task.id, title: task.title, source: 'chat' },
    reason: 'Asked in chat'
  })
  assert.equal(getTask(task.id)?.status, 'done')
  await undoLast()
  assert.equal(getTask(task.id)?.status, 'pending')
  void added
})

test('skip log stores bulk, gate, confidence and blocked reasons', () => {
  freshStore()
  recordSkip({
    source: 'gmail',
    sourceId: 'm1',
    subject: '50% off',
    sender: 'shop@example.com',
    reason: 'bulk',
    detail: 'bulk: List-Unsubscribe'
  })
  recordSkip({
    source: 'gmail',
    sourceId: 'm2',
    subject: 'FYI',
    sender: 'a@b.com',
    reason: 'gate_no',
    detail: 'The message did not ask you to do anything'
  })
  recordSkip({
    source: 'gmail',
    sourceId: 'm3',
    subject: 'Waybill',
    sender: 'DHL <service@service.com>',
    reason: 'authority_blocked',
    detail: 'Claims to be DHL'
  })
  const listed = listSkips()
  assert.equal(listed.length, 3)
  assert.equal(listed.find((row) => row.sourceId === 'm3')?.reason, 'authority_blocked')
  assert.equal(listed[0]?.sourceId, 'm3')
  recordSkip({
    source: 'gmail',
    sourceId: 'm1',
    subject: '50% off again',
    sender: 'shop@example.com',
    reason: 'bulk',
    detail: 'updated'
  })
  assert.equal(listSkips().filter((row) => row.sourceId === 'm1').length, 1)
})

test('a linked course folder indexes markdown and skips files outside it', async () => {
  const db = freshStore()
  const root = join(process.env.AM_TEST_USERDATA!, 'course')
  mkdirSync(join(root, 'notes'), { recursive: true })
  writeFileSync(join(root, 'notes', 'week1.md'), 'B+ trees. Hash indexes. Redo the worksheet.')
  writeFileSync(join(root, 'notes', 'ignore.key'), 'secret')
  const course = addCourse('DBMS', root)
  assert.equal(listCourses()[0]?.title, 'DBMS')
  setFileEmbedder(async () => Array.from({ length: EMBEDDING_DIM }, () => 0.01))
  const report = await indexFolder('course', course.id, root)
  assert.ok(report.files >= 1)
  assert.ok(report.chunks >= 1)
  const n = (db.prepare('SELECT COUNT(*) AS n FROM indexed_files').get() as { n: number }).n
  assert.equal(n, 1)
  removeCourse(course.id)
})
