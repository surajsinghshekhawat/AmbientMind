import assert from 'node:assert/strict'
import { test } from 'node:test'
import { uiaRole } from '../shared/uiaRoles'

test('Windows UIA control types map to the same roles Guide already matches', () => {
  assert.equal(uiaRole(50000), 'AXButton')
  assert.equal(uiaRole(50004), 'AXTextField')
  assert.equal(uiaRole(50005), 'AXLink')
  assert.equal(uiaRole(50030), 'AXTextArea')
  assert.equal(uiaRole(1), 'AXUnknown')
})
