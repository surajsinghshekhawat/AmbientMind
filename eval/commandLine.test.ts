import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseCommandLine, parseCommandLines } from '../shared/commandLine'
import { guideBlocks } from '../shared/companionMode'
import { looksDesktop, matchInstant } from '../shared/instant'
import { instantToCommands } from '../shared/instantLines'

test('planner lines parse the Freefall verbs', () => {
  assert.deepEqual(parseCommandLine('click 120 80'), {
    verb: 'click',
    x: 120,
    y: 80,
    button: 'left',
    count: 1
  })
  assert.deepEqual(parseCommandLine('scroll 0 0 0 360'), { verb: 'scroll', dy: 360 })
  assert.deepEqual(parseCommandLine('type "hello"'), { verb: 'type', text: 'hello' })
  assert.deepEqual(parseCommandLine('press cmd+t'), { verb: 'press', keys: ['cmd', 't'] })
  assert.deepEqual(parseCommandLine('open "Safari"'), { verb: 'open', target: 'Safari' })
  assert.deepEqual(parseCommandLine('point "Save"'), { verb: 'point', query: 'Save' })
})

test('prose and fences are ignored; at most eight lines run', () => {
  const lines = parseCommandLines('I will click Save.\n```\nclick\npress return\n```\n')
  assert.equal(lines.length, 2)
  assert.equal(lines[0]?.verb, 'click')
  assert.equal(lines[1]?.verb, 'press')
})

test('Guide blocks acting verbs', () => {
  assert.equal(guideBlocks('guide'), true)
  assert.equal(guideBlocks('drive'), false)
})

test('instant matches become one command line', () => {
  const hit = matchInstant('scroll down', { platform: 'mac' })
  assert.ok(hit)
  assert.deepEqual(instantToCommands(hit), [{ verb: 'scroll', dy: 360 }])
  assert.equal(looksDesktop('click the Send button'), true)
  assert.equal(looksDesktop('add a task call my friend'), false)
})
