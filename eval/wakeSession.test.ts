import assert from 'node:assert/strict'
import { test } from 'node:test'
import { IDLE_WAKE, advanceWake } from '../shared/wakeSession'

test('background speech never opens the notch', () => {
  const next = advanceWake(IDLE_WAKE, 'buy milk tomorrow', { final: true })
  assert.deepEqual(next.action, { type: 'ignore' })
  assert.equal(next.session.phase, 'idle')
})

test('a live wake partial opens listening with the words so far', () => {
  const next = advanceWake(IDLE_WAKE, 'Hey, Ambi, buy milk', { final: false })
  assert.deepEqual(next.action, { type: 'listen', heard: 'buy milk' })
  assert.equal(next.session.phase, 'open')
})

test('the phrase alone waits for the next utterance', () => {
  const next = advanceWake(IDLE_WAKE, 'Ambi', { final: true })
  assert.deepEqual(next.action, { type: 'listen', heard: '' })
  assert.equal(next.session.phase, 'open')
})

test('hearing the wake phrase again while open does not run it as a command', () => {
  const open = advanceWake(IDLE_WAKE, 'Ambi', { final: false }).session
  const again = advanceWake(open, 'Ambi', { final: true })
  assert.deepEqual(again.action, { type: 'listen', heard: '' })
  assert.equal(again.session.phase, 'open')
})

test('after the phrase, the next utterance is the command', () => {
  const waiting = advanceWake(IDLE_WAKE, 'Ambi', { final: true }).session
  const live = advanceWake(waiting, 'buy milk tomorrow', { final: false })
  assert.deepEqual(live.action, { type: 'listen', heard: 'buy milk tomorrow' })
  const done = advanceWake(waiting, 'buy milk tomorrow', { final: true })
  assert.deepEqual(done.action, { type: 'run', command: 'buy milk tomorrow' })
  assert.equal(done.session.phase, 'open')
})

test('after one command the session stays open for the next thing', () => {
  const waiting = advanceWake(IDLE_WAKE, 'Ambi', { final: true }).session
  const first = advanceWake(waiting, 'Hi', { final: true })
  assert.equal(first.session.phase, 'open')
  const second = advanceWake(first.session, 'buy milk tomorrow', { final: true })
  assert.deepEqual(second.action, { type: 'run', command: 'buy milk tomorrow' })
  assert.equal(second.session.phase, 'open')
})

test('that is all closes the conversation', () => {
  const open = advanceWake(IDLE_WAKE, 'Ambi', { final: true }).session
  const next = advanceWake(open, "that's all", { final: true })
  assert.deepEqual(next.action, { type: 'dismiss' })
  assert.equal(next.session.phase, 'idle')
})

test('silence after the phrase keeps the conversation open', () => {
  const waiting = advanceWake(IDLE_WAKE, 'Ambi', { final: true }).session
  const next = advanceWake(waiting, '', { final: true })
  assert.deepEqual(next.action, { type: 'listen', heard: '' })
  assert.equal(next.session.phase, 'open')
})
