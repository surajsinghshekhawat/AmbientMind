import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EXTRACTION_SCHEMA } from '../prompts/taskExtraction'
import { geminiKey, toGeminiSchema } from './gemini'

test('Gemini schema turns anyOf-null into nullable', () => {
  const converted = toGeminiSchema(EXTRACTION_SCHEMA) as {
    properties: { tasks: { items: { properties: { deadline: { type: string; nullable: boolean } } } } }
  }
  assert.equal(converted.properties.tasks.items.properties.deadline.type, 'string')
  assert.equal(converted.properties.tasks.items.properties.deadline.nullable, true)
})

test('geminiKey is empty when the env is unset', () => {
  const previous = process.env.GEMINI_API_KEY
  delete process.env.GEMINI_API_KEY
  delete process.env.GOOGLE_API_KEY
  assert.equal(geminiKey(), '')
  if (previous !== undefined) process.env.GEMINI_API_KEY = previous
})
