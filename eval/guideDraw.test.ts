import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseGuideDraw } from '../shared/guideDraw'
import { arrowToFrame } from '../shared/overlayMarks'
import { parseCompanionIntent } from '../shared/intent'
import { routeVoice } from '../shared/voiceIntent'

test('circle, box, highlight and arrow name a control to draw on', () => {
  assert.deepEqual(parseGuideDraw('circle Export'), { kind: 'draw', shape: 'circle', query: 'Export' })
  assert.deepEqual(parseGuideDraw('box the Save button'), { kind: 'draw', shape: 'box', query: 'Save' })
  assert.deepEqual(parseGuideDraw('highlight Export'), { kind: 'draw', shape: 'highlight', query: 'Export' })
  assert.deepEqual(parseGuideDraw('draw an arrow to Export'), { kind: 'draw', shape: 'arrow', query: 'Export' })
  assert.deepEqual(parseGuideDraw('clear drawings'), { kind: 'clear' })
})

test('ordinary speech is not a drawing', () => {
  assert.equal(parseGuideDraw('buy milk tomorrow'), null)
  assert.equal(parseGuideDraw('where is Export?'), null)
})

test('the arrow tip lands on the named control', () => {
  const arrow = arrowToFrame({ x: 100, y: 80, width: 72, height: 24 })
  assert.equal(arrow.to.x, 136)
  assert.equal(arrow.to.y, 80)
  assert.ok(arrow.from.y < arrow.to.y)
  assert.ok(arrow.to.y - arrow.from.y >= 56)
})

test('move cursor, new tab and web search are companion actions', () => {
  assert.deepEqual(parseCompanionIntent('move to Export'), { kind: 'drive-move', query: 'Export' })
  assert.deepEqual(parseCompanionIntent('hover over Save'), { kind: 'drive-move', query: 'Save' })
  assert.deepEqual(parseCompanionIntent('open a new tab'), { kind: 'new-tab' })
  assert.deepEqual(parseCompanionIntent('new tab'), { kind: 'new-tab' })
  assert.deepEqual(parseCompanionIntent('search the web for invert colors'), {
    kind: 'web-search',
    query: 'invert colors',
    engine: 'duckduckgo'
  })
  assert.deepEqual(parseCompanionIntent('google for CS50'), {
    kind: 'web-search',
    query: 'CS50',
    engine: 'google'
  })
  assert.equal(routeVoice('circle Export').kind, 'drive')
  assert.equal(routeVoice('open a new tab').kind, 'drive')
  assert.equal(routeVoice('search the web for cats').kind, 'drive')
  assert.equal(routeVoice('search invert').kind, 'drive')
})
