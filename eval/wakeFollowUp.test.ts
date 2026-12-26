import assert from 'node:assert/strict'
import { test } from 'node:test'
import { followUpReply } from '../shared/wakeFollowUp'

const SCREEN_OFF = 'Turn on screen reading in Settings → Capture.'

test('how do I do that continues the last screen-reading reply', () => {
  const reply = followUpReply('how do I do that', SCREEN_OFF)
  assert.ok(reply)
  assert.match(reply, /Settings/)
  assert.match(reply, /Capture/)
  assert.match(reply, /Read the screen/)
  assert.doesNotMatch(reply, /AmbientMind is/)
})

test('how to do it and how do I turn it on get the same steps', () => {
  for (const phrase of ['how to do it', 'how do I turn it on', 'where is that setting']) {
    const reply = followUpReply(phrase, SCREEN_OFF)
    assert.ok(reply, phrase)
    assert.match(reply!, /Read the screen/)
  }
})

test('a new topic is not treated as a follow-up', () => {
  assert.equal(followUpReply('buy milk tomorrow', SCREEN_OFF), null)
  assert.equal(followUpReply('how do I do that', ''), null)
  assert.equal(followUpReply('what is a linked list?', SCREEN_OFF), null)
})
