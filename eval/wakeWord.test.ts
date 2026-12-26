import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseWakeUtterance } from '../shared/wakeWord'

test('wake phrase alone arms listening and keeps the command empty', () => {
  assert.deepEqual(parseWakeUtterance('Ambi'), { matched: true, command: '' })
  assert.deepEqual(parseWakeUtterance('ambi.'), { matched: true, command: '' })
})

test('speech recognition punctuation after the greeting still wakes', () => {
  assert.deepEqual(parseWakeUtterance('Hey, Ambi'), { matched: true, command: '' })
  assert.deepEqual(parseWakeUtterance('Hey, ambi.'), { matched: true, command: '' })
  assert.deepEqual(parseWakeUtterance('Okay, Ambi, buy milk tomorrow'), {
    matched: true,
    command: 'buy milk tomorrow'
  })
})

test('one breath keeps the command after the wake phrase', () => {
  assert.deepEqual(parseWakeUtterance('Ambi, buy milk tomorrow'), {
    matched: true,
    command: 'buy milk tomorrow'
  })
  assert.deepEqual(parseWakeUtterance('Okay Ambi where is Export?'), {
    matched: true,
    command: 'where is Export?'
  })
})

test('speech without the wake phrase is ignored', () => {
  assert.deepEqual(parseWakeUtterance('buy milk tomorrow'), { matched: false, command: '' })
  assert.deepEqual(parseWakeUtterance('ambient music please'), { matched: false, command: '' })
  assert.deepEqual(parseWakeUtterance('ambition'), { matched: false, command: '' })
  assert.deepEqual(parseWakeUtterance('Hey AmbientMind'), { matched: false, command: '' })
  assert.deepEqual(parseWakeUtterance(''), { matched: false, command: '' })
})

test('earlier speech in the same listen does not hide the wake phrase', () => {
  assert.deepEqual(
    parseWakeUtterance("So cycling water, hold on. And, oh, now it's just watered down. Hey, Ambi."),
    { matched: true, command: '' }
  )
  assert.deepEqual(parseWakeUtterance('anyway, hey ambi, open chrome'), {
    matched: true,
    command: 'open chrome'
  })
})

test('filler and common mishears still wake', () => {
  assert.deepEqual(parseWakeUtterance('Uh hey ambi'), { matched: true, command: '' })
  assert.deepEqual(parseWakeUtterance('Um, hey Ambi, buy milk'), {
    matched: true,
    command: 'buy milk'
  })
  assert.deepEqual(parseWakeUtterance('Amby'), { matched: true, command: '' })
  assert.deepEqual(parseWakeUtterance('Ambie'), { matched: true, command: '' })
  assert.deepEqual(parseWakeUtterance('Hey ambee'), { matched: true, command: '' })
  assert.deepEqual(parseWakeUtterance('A ambi'), { matched: true, command: '' })
})

test('the live AmbientMind mishear does not wake after the phrase change', () => {
  assert.deepEqual(parseWakeUtterance('Hey, ambient man.'), { matched: false, command: '' })
})
