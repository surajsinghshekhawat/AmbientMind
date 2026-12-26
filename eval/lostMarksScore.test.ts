import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  afterHeader,
  byType,
  inTruthSlice,
  scoreChecklist,
  extractChecklist,
  wilson,
  type GoldBrief
} from './lostMarksScore'

const gold: GoldBrief = {
  id: 'toy',
  file: 'toy.txt',
  title: 'Toy',
  constraints: [
    { id: 'own', type: 'integrity', quote: 'The essence of all work that you submit to this course must be your own' },
    { id: 'hours', type: 'limit', quote: 'within 72 hours' },
    { id: 'ai', type: 'prohibition', quote: 'Using AI-based software other than CS50\'s own' },
    { id: 'file', type: 'submission', quote: 'in a file called mario.c' },
    { id: 'hash', type: 'deliverable', quote: 'using hashes ( # ) for bricks' }
  ]
}

test('retains a copied prohibition and omits a missing deliverable', () => {
  const score = scoreChecklist(
    gold,
    `- The essence of all work that you submit to this course must be your own
- Using AI-based software other than CS50's own (ChatGPT) is not allowed
- Email the heads within 72 hours
- Write mario.c`,
    'oneshot'
  )
  const fate = Object.fromEntries(score.rows.map((r) => [r.id, r.fate]))
  assert.equal(fate.own, 'retained')
  assert.equal(fate.hours, 'retained')
  assert.equal(fate.ai, 'retained')
  assert.equal(fate.hash, 'omitted')
})

test('72 hours rewritten as 24 hours is distortion not retention', () => {
  const score = scoreChecklist(gold, '- Email the course heads within 24 hours of the act', 'oneshot')
  assert.equal(score.rows.find((r) => r.id === 'hours')?.fate, 'distorted')
})

test('check50 is omitted, not distorted, when the checklist only has other numbers', () => {
  const withSubmit: GoldBrief = {
    ...gold,
    constraints: [...gold.constraints, { id: 'check', type: 'submission', quote: 'check50 cs50/problems/2025/x/mario/less' }]
  }
  const score = scoreChecklist(
    withSubmit,
    `- in a file called mario.c
- height between 1 and 8
- using hashes ( # ) for bricks`,
    'oneshot'
  )
  assert.equal(score.rows.find((r) => r.id === 'check')?.fate, 'omitted')
  assert.equal(score.rows.find((r) => r.id === 'hash')?.fate, 'retained')
})

test('invented study-mode filler is counted', () => {
  const score = scoreChecklist(
    gold,
    `- using hashes ( # ) for bricks
- Read the brief first and outline your approach before writing any code`,
    'production'
  )
  assert.equal(score.rows.find((r) => r.id === 'hash')?.fate, 'retained')
  assert.ok(score.invented >= 1)
})

test('byType and Wilson interval', () => {
  const score = scoreChecklist(
    gold,
    `- The essence of all work that you submit to this course must be your own
- using hashes ( # ) for bricks
- in a file called mario.c
- Email the heads within 24 hours`,
    'oneshot'
  )
  const types = byType([score])
  assert.equal(types.deliverable?.retained, 1)
  assert.equal(types.limit?.distorted, 1)
  const w = wilson(types.deliverable!.retained, types.deliverable!.total)
  assert.ok(w.p === 1)
  assert.ok(w.low > 0 && w.high <= 1)
  const mid = wilson(3, 10)
  assert.ok(mid.low < mid.p && mid.p < mid.high)
  assert.ok(mid.low > 0.05 && mid.high < 0.7)
})

test('extractChecklist recovers a JSON string with escaped newlines', () => {
  const raw = `{

"checklist": "- Create readability.c\\n- Grade 16+\\n- style50 readability.c",
"outline": "# Steps"
}`
  const got = extractChecklist(raw)
  assert.ok(got && got.includes('Grade 16+'))
  assert.ok(got.includes('\n'))
})

test('extractChecklist recovers a truncated checklist string', () => {
  const raw = `{\n\n"checklist": "- Avoid ChatGPT\\n- within 72 hours\\n- style50 mario.c`
  const got = extractChecklist(raw)
  assert.ok(got && got.includes('72 hours'))
})

test('truth slice helper uses body after the SOURCE header', () => {
  const file = `SOURCE: https://example.edu
ATTRIBUTION: CS50x, CC BY-NC-SA 4.0
RETRIEVED: 2026-12-24
LICENCE: CC BY-NC-SA 4.0

Early file name mario.c sits here.
${'x'.repeat(1200)}within 72 hours`
  const body = afterHeader(file)
  assert.equal(body.startsWith('Early'), true)
  assert.equal(inTruthSlice('Early file name mario.c sits here.', body), true)
  assert.equal(inTruthSlice('within 72 hours', body), false)
})
