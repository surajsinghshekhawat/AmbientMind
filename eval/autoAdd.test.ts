import assert from 'node:assert/strict'
import test from 'node:test'
import { AUTO_ADD_THRESHOLD, EXTRACT_MIN_CONFIDENCE, canAutoAdd } from '../shared/autoAdd'

test('default auto-add is off, extract floor is 0.6, opt-in threshold is 0.9', () => {
  assert.equal(EXTRACT_MIN_CONFIDENCE, 0.6)
  assert.equal(AUTO_ADD_THRESHOLD, 0.9)
  assert.equal(
    canAutoAdd({ authority: 'trusted', confidence: 0.95, verified: true, threshold: null }),
    false
  )
})

test('auto-add needs a trusted sender, a verified quote, and the threshold', () => {
  const ok = { confidence: 0.95, verified: true, threshold: AUTO_ADD_THRESHOLD }
  assert.equal(canAutoAdd({ ...ok, authority: 'trusted' }), true)
  assert.equal(canAutoAdd({ ...ok, authority: 'unverified' }), false)
  assert.equal(canAutoAdd({ ...ok, authority: 'blocked' }), false)
  assert.equal(canAutoAdd({ authority: 'trusted', confidence: 0.8, verified: true, threshold: AUTO_ADD_THRESHOLD }), false)
  assert.equal(canAutoAdd({ authority: 'trusted', confidence: 0.95, verified: false, threshold: AUTO_ADD_THRESHOLD }), false)
  assert.equal(canAutoAdd({ authority: 'trusted', confidence: 0.5, verified: true, threshold: 0.7 }), false)
})
