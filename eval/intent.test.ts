import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseCompanionIntent } from '../shared/intent'
import { routeVoice } from '../shared/voiceIntent'

test('where-is stays Guide, click is Drive', () => {
  assert.equal(parseCompanionIntent('where is Export?'), null)
  assert.equal(routeVoice('where is Export?').kind, 'screen-help')
  assert.deepEqual(parseCompanionIntent('click Export'), { kind: 'drive-press', query: 'Export' })
  assert.equal(routeVoice('click Export').kind, 'drive')
  assert.deepEqual(parseCompanionIntent('press the Submit button'), { kind: 'drive-press', query: 'Submit' })
})

test('remember and forget are memory, not tasks', () => {
  assert.deepEqual(parseCompanionIntent('remember I teach CS50 on Tuesdays'), {
    kind: 'remember',
    fact: 'I teach CS50 on Tuesdays'
  })
  assert.equal(routeVoice('remember I teach CS50 on Tuesdays').kind, 'memory')
  assert.deepEqual(parseCompanionIntent('forget office hours'), { kind: 'forget', query: 'office hours' })
  assert.deepEqual(parseCompanionIntent("I'm a teacher"), { kind: 'role', role: 'teacher' })
  assert.deepEqual(parseCompanionIntent('I am a student'), { kind: 'role', role: 'student' })
  assert.deepEqual(parseCompanionIntent('Okay, remember that I like tea'), {
    kind: 'remember',
    fact: 'I like tea'
  })
  assert.equal(parseCompanionIntent('remember to brush my teeth'), null)
})

test('scroll, search, open app and stop are built-ins', () => {
  assert.deepEqual(parseCompanionIntent('scroll down'), { kind: 'drive-scroll', dy: 3 })
  assert.deepEqual(parseCompanionIntent('scroll up'), { kind: 'drive-scroll', dy: -3 })
  assert.deepEqual(parseCompanionIntent('search invert'), { kind: 'search', query: 'invert' })
  assert.deepEqual(parseCompanionIntent('open Word'), { kind: 'open-app', name: 'Word' })
  assert.deepEqual(parseCompanionIntent('stop'), { kind: 'stop' })
  assert.equal(routeVoice('scroll down').kind, 'drive')
  assert.equal(routeVoice('open Word').kind, 'drive')
})

test('open URL and ordinary tasks are not companion Drive', () => {
  assert.equal(parseCompanionIntent('open https://example.com/brief.pdf'), null)
  assert.equal(routeVoice('open https://example.com/brief.pdf').kind, 'open')
  assert.equal(parseCompanionIntent('buy milk tomorrow'), null)
  assert.equal(routeVoice('buy milk tomorrow').kind, 'add')
  assert.equal(parseCompanionIntent('click'), null)
})
