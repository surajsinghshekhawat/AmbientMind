import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchTasks, parseHelpQuery, placeBlocks, verifyTruthLines } from '../shared/session'
import type { Task } from '../shared/types'

function task(id: string, title: string, patch: Partial<Task> = {}): Task {
  return {
    id,
    title,
    deadline: null,
    priority: 'medium',
    source: 'manual',
    sourceId: null,
    people: [],
    rawContext: null,
    confidence: 1,
    status: 'pending',
    createdAt: '2026-12-14T09:00:00.000Z',
    completedAt: null,
    snoozedUntil: null,
    sourceUrl: null,
    evidence: null,
    ...patch
  }
}

const BODY = `The DBMS assignment is due Friday 5pm.
Submit a schema diagram and a short report. Do not email the zip.`

test('help me with X is a session start, resume is separate', () => {
  assert.deepEqual(parseHelpQuery('help me with DBMS'), { intent: 'start', target: 'DBMS' })
  assert.deepEqual(parseHelpQuery('help with the lab report'), { intent: 'start', target: 'lab report' })
  assert.deepEqual(parseHelpQuery('resume DBMS'), { intent: 'resume', target: 'DBMS' })
  assert.deepEqual(parseHelpQuery('help me start'), { intent: 'kit', target: '' })
  assert.deepEqual(parseHelpQuery('help me start DBMS'), { intent: 'kit', target: 'DBMS' })
  assert.equal(parseHelpQuery('open the brief'), null)
})

test('two matching tasks are never collapsed to a guess', () => {
  const tasks = [task('a', 'DBMS assignment'), task('b', 'DBMS lab'), task('c', 'Renew passport')]
  const match = matchTasks('DBMS', tasks)
  assert.equal(match.kind, 'many')
  if (match.kind !== 'many') return
  assert.deepEqual(
    match.tasks.map((item) => item.id).sort(),
    ['a', 'b']
  )
})

test('a unique title match starts that task', () => {
  const match = matchTasks('passport', [task('a', 'DBMS assignment'), task('c', 'Renew passport')])
  assert.equal(match.kind, 'one')
  if (match.kind !== 'one') return
  assert.equal(match.task.id, 'c')
})

test('nothing close enough is none, not a guess', () => {
  assert.equal(matchTasks('quantum optics', [task('a', 'DBMS assignment')]).kind, 'none')
})

test('truth lines whose quote is not in the source are dropped', () => {
  const items = [{ id: 'src-1', title: 'Mail', body: BODY }]
  const kept = verifyTruthLines(
    [
      { text: 'Due Friday 5pm', quote: 'due Friday 5pm', source: 'src-1' },
      { text: 'Write the whole solution', quote: 'include the answer key', source: 'src-1' },
      { text: 'Invented source', quote: 'due Friday 5pm', source: 'missing' },
      { text: 'Empty', quote: '', source: 'src-1' }
    ],
    items
  )
  assert.equal(kept.length, 1)
  assert.equal(kept[0]?.text, 'Due Friday 5pm')
  assert.match(kept[0]?.quote ?? '', /due Friday 5pm/i)
})

test('plan blocks land in free weekday hours before the deadline', () => {
  const now = new Date(2026, 11, 14, 9, 7) // Monday 09:07 local
  const deadline = new Date(2026, 11, 18, 17, 0)
  const busyStart = new Date(2026, 11, 14, 9, 15).getTime()
  const placed = placeBlocks(
    [
      { title: 'Read the brief', estimateMin: 30, dependsOn: [] },
      { title: 'Outline the work', estimateMin: 45, dependsOn: ['Read the brief'] }
    ],
    [{ start: busyStart, end: busyStart + 45 * 60_000 }],
    { now, deadline, workStart: 9, workEnd: 17 }
  )
  assert.equal(placed.length, 2)
  assert.ok(placed[0]?.blockStart)
  assert.ok(placed[1]?.blockStart)
  const first = new Date(placed[0]!.blockStart!)
  const second = new Date(placed[1]!.blockStart!)
  assert.equal(first.getHours(), 10)
  assert.equal(first.getMinutes(), 0)
  assert.ok(second.getTime() >= new Date(placed[0]!.blockEnd!).getTime())
})

test('a step that cannot fit before the deadline stays unscheduled', () => {
  const now = new Date(2026, 11, 14, 16, 0)
  const deadline = new Date(2026, 11, 14, 17, 0)
  const [step] = placeBlocks([{ title: 'Draft a first pass', estimateMin: 180, dependsOn: [] }], [], {
    now,
    deadline,
    workStart: 9,
    workEnd: 17
  })
  assert.equal(step?.blockStart, null)
})
