import assert from 'node:assert/strict'
import { test } from 'node:test'
import { greetingReply, isScreenCaptureIntent, parseVoiceCommand, routeVoice } from '../shared/voiceIntent'

test('recognises the phrasing from the product ask', () => {
  assert.equal(
    isScreenCaptureIntent('hey AmbientMind, add this on my screen to the task'),
    true
  )
})

test('recognises shorter screen-capture phrasings', () => {
  for (const phrase of [
    'add what is on my screen',
    "add what's on the screen",
    'capture the screen',
    'capture my screen and set it for tomorrow',
    'make a task from my screen',
    'turn my screen into a task',
    'read the screen',
    'see my screen',
    'see my screen, add this task and deadline is tomorrow'
  ]) {
    assert.equal(isScreenCaptureIntent(phrase), true, phrase)
  }
})

test('leaves ordinary task wording alone', () => {
  for (const phrase of [
    'buy milk tomorrow',
    'email Sarah the budget',
    'add a reminder to call mom',
    'finish the vendor questionnaire by Thursday'
  ]) {
    assert.equal(isScreenCaptureIntent(phrase), false, phrase)
  }
})

test('"this task" or "that todo" without the screen is a task, not a capture', () => {
  for (const phrase of [
    'Finish this task by Friday',
    'update that todo about rent',
    'add this to my tasks',
    'file this as a task',
    'move this task to tomorrow'
  ]) {
    assert.equal(isScreenCaptureIntent(phrase), false, phrase)
  }
})

test('the word "screen" in a task is not a capture', () => {
  for (const phrase of [
    'fix the screen door tomorrow',
    'screen the candidates for the role',
    'my screen time is too high, cut it',
    'order a screen protector',
    'add cleaning the screen to my list',
    'put the review on screen share tomorrow',
    'the bug shows on my screen and I need to report it'
  ]) {
    assert.equal(isScreenCaptureIntent(phrase), false, phrase)
  }
})

test('the orchestrator sends help and resume to a session', () => {
  assert.deepEqual(routeVoice('help me with DBMS'), { kind: 'session', intent: 'start', target: 'DBMS' })
  assert.deepEqual(routeVoice('resume the lab report'), { kind: 'session', intent: 'resume', target: 'lab report' })
  assert.equal(routeVoice('help me start').kind, 'session')
})

test('where-is and error questions are screen help, not a new task', () => {
  assert.equal(routeVoice('where is Export?').kind, 'screen-help')
  assert.equal(routeVoice('what does this error mean?').kind, 'screen-help')
})

test('open a URL or path is an action, not an add', () => {
  const url = routeVoice('open https://example.com/brief.pdf')
  assert.equal(url.kind, 'open')
  if (url.kind !== 'open') return
  assert.equal(url.open.kind, 'open_url')
  const file = routeVoice('open ~/Papers/brief.pdf')
  assert.equal(file.kind, 'open')
})

test('mark done and snooze are instant grammar', () => {
  assert.deepEqual(parseVoiceCommand('mark done'), { type: 'done', query: '' })
  assert.deepEqual(parseVoiceCommand('mark the report done'), { type: 'done', query: 'report' })
  assert.deepEqual(parseVoiceCommand("that's done"), { type: 'done', query: '' })
  assert.deepEqual(parseVoiceCommand('hide that until tomorrow'), { type: 'snooze', query: '', when: 'tomorrow' })
  assert.deepEqual(parseVoiceCommand('snooze DBMS until Friday'), { type: 'snooze', query: 'DBMS', when: 'Friday' })
  assert.deepEqual(parseVoiceCommand('open the brief'), { type: 'open-brief' })
  assert.deepEqual(parseVoiceCommand('undo that'), { type: 'undo' })
  assert.deepEqual(parseVoiceCommand('brief me'), { type: 'briefing' })
  assert.equal(routeVoice('mark done').kind, 'command')
  assert.equal(routeVoice('open the brief').kind, 'command')
  assert.equal(routeVoice('undo').kind, 'command')
})

test('plain tasks still add, including finish-by wording', () => {
  assert.equal(routeVoice('buy milk tomorrow').kind, 'add')
  assert.equal(routeVoice('finish the vendor questionnaire by Thursday').kind, 'add')
  assert.equal(routeVoice('email Sarah the budget').kind, 'add')
  assert.equal(routeVoice("add what's on my screen").kind, 'screen-capture')
  assert.equal(routeVoice("what's on my screen").kind, 'screen-help')
  assert.equal(routeVoice("tell me what's on my screen").kind, 'screen-help')
})

test('unmatched talk goes to the model, not onto the task list', () => {
  for (const phrase of ["that's dumb", 'I was just talking', "I didn't mean that"]) {
    assert.equal(routeVoice(phrase).kind, 'chat', phrase)
  }
})

test('greetings and ordinary questions are chat, not a new task', () => {
  for (const phrase of ['Hi', 'hello', 'How are you?', 'thanks', 'What is a linked list?', 'what time is it']) {
    assert.equal(routeVoice(phrase).kind, 'chat', phrase)
  }
  assert.equal(greetingReply('Hi'), 'Hi. What do you need?')
  assert.equal(greetingReply('thanks'), "You're welcome.")
  assert.equal(greetingReply('buy milk tomorrow'), null)
})
