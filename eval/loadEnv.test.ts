import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { loadResearchEnv } from './loadEnv'

const tmpRoot = () => {
  const parent = process.env.TMPDIR ?? join(process.cwd(), '.local', 'tmp')
  mkdirSync(parent, { recursive: true })
  return mkdtempSync(join(parent, 'am-env-'))
}

test('loadResearchEnv reads GEMINI_API_KEY from .env without clobbering the shell', () => {
  const root = tmpRoot()
  writeFileSync(join(root, '.env'), 'GEMINI_API_KEY=from-file\nGEMINI_MODEL=gemini-2.5-flash\n')
  const previous = process.env.GEMINI_MODEL
  delete process.env.GEMINI_MODEL
  process.env.GEMINI_API_KEY = 'from-shell'
  loadResearchEnv(root)
  assert.equal(process.env.GEMINI_API_KEY, 'from-shell')
  assert.equal(process.env.GEMINI_MODEL, 'gemini-2.5-flash')
  if (previous === undefined) delete process.env.GEMINI_MODEL
  else process.env.GEMINI_MODEL = previous
  delete process.env.GEMINI_API_KEY
})

test('a missing env file is a no-op', () => {
  loadResearchEnv(tmpRoot())
})
