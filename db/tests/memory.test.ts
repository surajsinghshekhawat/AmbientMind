import assert from 'node:assert/strict'
import { test } from 'node:test'
import { forgetFacts, getMemoryRole, listMemoryFacts, listWorkflows, rememberFact, saveWorkflow, setMemoryRole } from '../../electron/services/memoryStore'
import { freshStore } from './helpers'

test('memory tables exist and round-trip a fact and a role', () => {
  const db = freshStore()
  const names = db
    .prepare<[], { name: string }>(`SELECT name FROM sqlite_master WHERE type = 'table'`)
    .all()
    .map((row) => row.name)
  assert.ok(names.includes('memory_facts'))
  assert.ok(names.includes('memory_profile'))

  setMemoryRole('teacher')
  assert.equal(getMemoryRole(), 'teacher')
  const fact = rememberFact('Office hours Tue 4-5')
  assert.equal(listMemoryFacts()[0]?.text, fact.text)
  assert.equal(forgetFacts('office hours'), 1)
  assert.equal(listMemoryFacts().length, 0)
})

test('workflows round-trip locally', () => {
  freshStore()
  saveWorkflow('open grades', [{ kind: 'press', query: 'Grades' }])
  assert.equal(listWorkflows()[0]?.name, 'open grades')
  assert.equal(listWorkflows()[0]?.steps[0]?.query, 'Grades')
})
