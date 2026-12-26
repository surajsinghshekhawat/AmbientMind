import assert from 'node:assert/strict'
import { test } from 'node:test'
import { packMemory } from '../shared/memory'

test('packMemory keeps role and matching facts, not the whole store', () => {
  const packed = packMemory({
    role: 'teacher',
    aboutMe: 'I teach CS50.',
    query: 'office hours',
    facts: [
      { id: '1', text: 'Office hours Tue 4-5', source: 'user' },
      { id: '2', text: 'I use Preview for PDFs', source: 'user' },
      { id: '3', text: 'Lab is Thursday 2pm', source: 'user' }
    ]
  })
  assert.match(packed, /teacher/)
  assert.match(packed, /Office hours/)
  assert.doesNotMatch(packed, /Preview/)
})

test('empty memory packs to an empty string', () => {
  assert.equal(packMemory({ role: null, aboutMe: '', query: 'hello', facts: [] }), '')
})
