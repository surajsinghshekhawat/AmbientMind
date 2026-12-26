import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describeMemory, matchDeviceAsk } from '../shared/deviceAsk'
import { parseOpenInside } from '../shared/openInside'
import { matchInstant } from '../shared/instant'

test('clock, battery, model, and memory questions are answered without a model', () => {
  assert.deepEqual(matchDeviceAsk('What is the time'), { kind: 'time' })
  assert.deepEqual(matchDeviceAsk('What is my charge'), { kind: 'battery' })
  assert.deepEqual(matchDeviceAsk('What model are you running on currently'), { kind: 'model' })
  assert.deepEqual(
    matchDeviceAsk("Exactly is what I'm asking what large language, large language model are you currently running on"),
    { kind: 'model' }
  )
  assert.deepEqual(matchDeviceAsk('What do you know about me?'), { kind: 'memory' })
})

test('Bluetooth and Wi-Fi toggles are device asks', () => {
  assert.deepEqual(matchDeviceAsk('Uh, turn on Bluetooth'), { kind: 'bluetooth', on: true })
  assert.deepEqual(matchDeviceAsk('turn off wifi'), { kind: 'wifi', on: false })
  assert.deepEqual(matchDeviceAsk('Okay, turn on Bluetooth'), { kind: 'bluetooth', on: true })
})

test('ordinary talk is not a device ask', () => {
  assert.equal(matchDeviceAsk('buy milk tomorrow'), null)
  assert.equal(matchDeviceAsk('open Safari'), null)
  assert.equal(matchDeviceAsk('who was PewDiePie'), null)
})

test('Okay is stripped so open VS Code still hits the grammar', () => {
  assert.equal(matchInstant('Okay, open VS code', { platform: 'mac' })?.kind, 'open')
})

test('open a site inside an app is not treated as an app name', () => {
  assert.equal(matchInstant('Open YouTube inside Google Chrome', { platform: 'mac' }), null)
  assert.deepEqual(parseOpenInside('Open YouTube inside Google Chrome'), {
    site: 'YouTube',
    url: 'https://www.youtube.com',
    app: 'Google Chrome'
  })
})

test('memory answers from the saved profile, not a guess', () => {
  assert.match(
    describeMemory({ name: 'Suraj', aboutMe: 'I teach CS50.', role: 'teacher', facts: ['Office hours are Tuesday.'] }),
    /Suraj/
  )
  assert.match(describeMemory({ name: '', aboutMe: '', role: null, facts: [] }), /do not have/)
})
