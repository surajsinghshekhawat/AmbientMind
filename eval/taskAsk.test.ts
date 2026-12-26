import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Task } from '../shared/types'
import { formatTaskAsk, matchTaskAsk } from '../shared/taskAsk'

const NOW = Date.parse('2026-12-26T12:00:00')

function task(partial: Partial<Task> & Pick<Task, 'id' | 'title'>): Task {
  return {
    deadline: null,
    priority: 'medium',
    source: 'manual',
    sourceId: null,
    people: [],
    rawContext: null,
    confidence: 1,
    status: 'pending',
    createdAt: '2026-12-26T08:00:00.000Z',
    completedAt: null,
    snoozedUntil: null,
    sourceUrl: null,
    evidence: null,
    ...partial
  }
}

test('task count, overdue, and today questions are answered without a model', () => {
  assert.deepEqual(matchTaskAsk('how many tasks do I have'), { kind: 'count' })
  assert.deepEqual(matchTaskAsk('How many tasks are left today?'), { kind: 'today-count' })
  assert.deepEqual(matchTaskAsk('what tasks are overdue'), { kind: 'overdue' })
  assert.deepEqual(matchTaskAsk("what's due today"), { kind: 'today' })
  assert.deepEqual(matchTaskAsk('list my tasks'), { kind: 'list' })
  assert.deepEqual(matchTaskAsk('Okay, how many tasks left'), { kind: 'count' })
})

test('ordinary talk and adds are not task-list questions', () => {
  assert.equal(matchTaskAsk('buy milk tomorrow'), null)
  assert.equal(matchTaskAsk('add a task call my friend'), null)
  assert.equal(matchTaskAsk('what is the time'), null)
  assert.equal(matchTaskAsk('open Safari'), null)
})

test('answers come from the open list, not from a guess', () => {
  const tasks = [
    task({ id: '1', title: 'Renew the domain registration' }),
    task({ id: '2', title: 'Book the flights', deadline: '2026-12-26T18:00:00.000Z' }),
    task({ id: '3', title: 'Pay rent', deadline: '2026-12-20T10:00:00.000Z' }),
    task({ id: '4', title: 'Done already', status: 'done' })
  ]
  assert.equal(formatTaskAsk({ kind: 'count' }, tasks, NOW), 'You have 3 open tasks.')
  assert.match(formatTaskAsk({ kind: 'overdue' }, tasks, NOW), /Pay rent/)
  assert.doesNotMatch(formatTaskAsk({ kind: 'overdue' }, tasks, NOW), /Renew the domain/)
  assert.match(formatTaskAsk({ kind: 'today' }, tasks, NOW), /Book the flights/)
  assert.match(formatTaskAsk({ kind: 'today' }, tasks, NOW), /Pay rent/)
  assert.equal(formatTaskAsk({ kind: 'today-count' }, tasks, NOW), 'You have 2 tasks due today.')
  assert.match(formatTaskAsk({ kind: 'list' }, tasks, NOW), /Renew the domain registration/)
})
