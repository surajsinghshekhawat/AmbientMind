import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EXCLUDED_WIN_PROCESSES, isExcludedWinProcess } from '../shared/screenRead'

test('Windows password managers are excluded from screen reading', () => {
  assert.ok(EXCLUDED_WIN_PROCESSES.includes('1password'))
  assert.equal(isExcludedWinProcess('1Password'), true)
  assert.equal(isExcludedWinProcess('Bitwarden'), true)
  assert.equal(isExcludedWinProcess('notepad'), false)
})
