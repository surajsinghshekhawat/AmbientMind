import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isEchoOfReply } from '../shared/wakeEcho'
import { IDLE_WAKE, advanceWake } from '../shared/wakeSession'

test('the spoken reply coming back through the mic is treated as echo', () => {
  assert.equal(isEchoOfReply('Hi. What do you need?', 'Hi. What do you need?'), true)
  assert.equal(isEchoOfReply('hi what do you need', 'Hi. What do you need?'), true)
  assert.equal(isEchoOfReply('Added Buy milk', 'Added “Buy milk”'), true)
})

test('a new user command is not treated as echo', () => {
  assert.equal(isEchoOfReply('buy milk tomorrow', 'Hi. What do you need?'), false)
  assert.equal(isEchoOfReply('Hi', 'Hi. What do you need?'), false)
  assert.equal(isEchoOfReply('', 'Hi. What do you need?'), false)
})

test('without the echo check, the spoken reply would run as the next command', () => {
  const open = advanceWake(IDLE_WAKE, 'Ambi', { final: true }).session
  const looped = advanceWake(open, 'Hi. What do you need?', { final: true })
  assert.deepEqual(looped.action, { type: 'run', command: 'Hi. What do you need?' })
  assert.equal(isEchoOfReply('Hi. What do you need?', 'Hi. What do you need?'), true)
})
