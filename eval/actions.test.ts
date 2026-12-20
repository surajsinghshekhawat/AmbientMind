import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseFilePath, parseHttpUrl, parseOpenRequest, parseUndoQuery, previewLine } from '../shared/actions'

test('only http(s) URLs count as something to open', () => {
  assert.equal(parseHttpUrl('see https://example.com/a'), 'https://example.com/a')
  assert.equal(parseHttpUrl('javascript:alert(1)'), null)
  assert.equal(parseHttpUrl('file:///etc/passwd'), null)
})

test('open requests need the verb and a target', () => {
  assert.deepEqual(parseOpenRequest('open https://example.com/brief.pdf'), {
    kind: 'open_url',
    url: 'https://example.com/brief.pdf'
  })
  assert.deepEqual(parseOpenRequest('open ~/Papers/brief.pdf'), {
    kind: 'open_path',
    path: '~/Papers/brief.pdf'
  })
  assert.equal(parseOpenRequest('https://example.com/brief.pdf'), null)
  assert.equal(parseOpenRequest('what should I open?'), null)
})

test('preview names the host or the file', () => {
  assert.equal(previewLine('open_url', { url: 'https://example.com/brief.pdf' }), 'I will open example.com')
  assert.equal(previewLine('open_path', { path: '/Users/me/Papers/brief.pdf' }), 'I will open brief.pdf')
})

test('start-kit files and Gmail drafts are described, not written, in the preview', () => {
  assert.equal(previewLine('create_file', { path: '/work/checklist.md', content: '# Checklist' }), 'I will create checklist.md')
  assert.equal(
    previewLine('compose_email', { to: 'tutor@college.edu', subject: 'Q', body: 'Hi', url: 'https://mail.google.com/mail/?view=cm' }),
    'I will open a Gmail draft to tutor@college.edu'
  )
})

test('calendar blocks are described, not written, in the preview', () => {
  const line = previewLine('calendar_block', {
    title: 'Read the brief',
    start: new Date(2026, 11, 16, 10, 0).toISOString(),
    durationMin: 30
  })
  assert.match(line, /^I will block /)
  assert.match(line, /Read the brief/)
})

test('file paths do not swallow a following sentence', () => {
  assert.equal(parseFilePath('open /Users/me/brief.pdf please'), '/Users/me/brief.pdf')
})

test('undo last is recognised without a model', () => {
  assert.equal(parseUndoQuery('undo'), true)
  assert.equal(parseUndoQuery('undo that'), true)
  assert.equal(parseUndoQuery('take that back'), true)
  assert.equal(parseUndoQuery('add milk'), false)
})
