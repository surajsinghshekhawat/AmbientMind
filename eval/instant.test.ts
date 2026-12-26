import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchInstant } from '../shared/instant'

test('Freefall instant grammar matches short desktop lines', () => {
  const cases: Array<[string, string, Record<string, unknown>]> = [
    ['scroll down', 'scroll', { dy: 360 }],
    ['Scroll up 5', 'scroll', { dy: -600 }],
    ['scroll down by 2 notches', 'scroll', { dy: 240 }],
    ['scroll down a bit', 'scroll', { dy: 120 }],
    ['scroll up a lot', 'scroll', { dy: -960 }],
    ['please scroll down.', 'scroll', { dy: 360 }],
    ['Scroll down a full page', 'scroll', { pages: 1, dy: 0 }],
    ['scroll down a page', 'scroll', { pages: 1 }],
    ['scroll up one whole screen', 'scroll', { pages: -1 }],
    ['scroll down 2 pages', 'scroll', { pages: 2 }],
    ['scroll down three pages', 'scroll', { pages: 3 }],
    ['scroll up half a page', 'scroll', { pages: -0.5 }],
    ['page down', 'scroll', { pages: 1 }],
    ['Page up.', 'scroll', { pages: -1 }],
    ['Another page, please', 'scroll', { pages: 1 }],
    ['one more page', 'scroll', { pages: 1 }],
    ['next tab', 'press', { keys: ['control', 'tab'] }],
    ['go to the previous tab', 'press', { keys: ['control', 'shift', 'tab'] }],
    ['zoom in', 'press', { keys: ['cmd', '='] }],
    ['zoom out', 'press', { keys: ['cmd', '-'] }],
    ['press cmd+t', 'press', { keys: ['cmd', 't'] }],
    ['press\tcmd+t', 'press', { keys: ['cmd', 't'] }],
    ['press command shift t', 'press', { keys: ['cmd', 'shift', 't'] }],
    ['press return', 'press', { keys: ['return'] }],
    ['click', 'click', { count: 1, button: 'left' }],
    ['double click', 'click', { count: 2 }],
    ['right-click here', 'click', { button: 'right' }],
    ['type hello world', 'type', { text: 'hello world' }],
    ['type "see you at 5, ok"', 'type', { text: 'see you at 5, ok' }],
    ['open Safari', 'open', { text: 'Safari' }],
    ['open the Downloads folder', 'open', { text: 'Downloads' }],
    ['open System Settings', 'open', { text: 'System Settings' }],
    ['open Google Chrome', 'open', { text: 'Google Chrome' }]
  ]
  for (const [text, kind, extra] of cases) {
    const hit = matchInstant(text, { platform: 'mac' })
    assert.ok(hit, text)
    assert.equal(hit.kind, kind, text)
    for (const [key, value] of Object.entries(extra)) {
      assert.deepEqual((hit as Record<string, unknown>)[key], value, `${text} ${key}`)
    }
  }
})

test('everything else goes to the planner', () => {
  for (const text of [
    'find the cheapest flight to Lisbon',
    'open settings and turn on dark mode',
    'open the file in Preview',
    'type a reply to Anna',
    'type thanks, see you then',
    'press the blue button',
    'scroll down and click buy',
    'scroll down 500',
    'click the Send button',
    'again',
    'a little more',
    '',
    '   ',
    'type',
    'open',
    'add a task call my friend in 20 minutes'
  ]) {
    assert.equal(matchInstant(text, { platform: 'mac' }), null, text)
  }
})

test('browser-only shortcuts match only in a known browser', () => {
  assert.equal(matchInstant('new tab', { platform: 'mac', app: 'Notes' }), null)
  assert.deepEqual(matchInstant('new tab', { platform: 'mac', app: 'Google Chrome' }), {
    kind: 'press',
    keys: ['cmd', 't']
  })
  assert.deepEqual(matchInstant('undo', { platform: 'mac', app: 'Notes' }), {
    kind: 'press',
    keys: ['cmd', 'z']
  })
})

test('again repeats the last scroll within 15 seconds', () => {
  const lastScroll = { at: 1_000, dx: 0, dy: 360 }
  assert.deepEqual(matchInstant('again', { platform: 'mac', lastScroll, now: 5_000 }), {
    kind: 'repeat',
    dx: 0,
    dy: 360,
    scale: 1
  })
  assert.deepEqual(matchInstant('a little more', { platform: 'mac', lastScroll, now: 5_000 }), {
    kind: 'repeat',
    dx: 0,
    dy: 360,
    scale: 0.5
  })
  assert.equal(matchInstant('again', { platform: 'mac', lastScroll, now: 20_000 }), null)
})

test('Ambi and please are stripped before the grammar runs', () => {
  assert.equal(matchInstant('Ambi, scroll down', { platform: 'mac' })?.kind, 'scroll')
  assert.equal(matchInstant('hey ambi open Safari', { platform: 'mac' })?.kind, 'open')
})
