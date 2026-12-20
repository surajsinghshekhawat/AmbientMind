import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import {
  approve,
  cancelProposed,
  getAction,
  listProposed,
  refuseProposed,
  setOpener,
  submit
} from '../../electron/services/actions'
import { listActive } from '../../electron/services/taskStore'
import { freshStore } from './helpers'

afterEach(() => setOpener(null))

function mockShell() {
  const opened: { kind: 'path' | 'url'; target: string }[] = []
  setOpener({
    openPath: async (path) => {
      opened.push({ kind: 'path', target: path })
      return ''
    },
    openExternal: async (url) => {
      opened.push({ kind: 'url', target: url })
    }
  })
  return opened
}

test('proposing an open does nothing until approved', async () => {
  freshStore()
  const opened = mockShell()
  const result = await submit({
    kind: 'open_url',
    payload: { url: 'https://example.com/brief.pdf' },
    reason: 'Asked in chat'
  })
  assert.equal(result.status, 'proposed')
  assert.equal(result.preview.preview, 'I will open example.com')
  assert.deepEqual(opened, [])
  assert.equal(listProposed().length, 1)
})

test('cancel of a proposed open does not open anything', async () => {
  freshStore()
  const opened = mockShell()
  const result = await submit({
    kind: 'open_path',
    payload: { path: '/Users/me/brief.pdf' },
    reason: 'Asked in chat'
  })
  cancelProposed()
  assert.deepEqual(opened, [])
  assert.equal(listProposed().length, 0)
  assert.equal(getAction(result.id)?.status, 'refused')
})

test('reject of one proposed open does not open it', async () => {
  freshStore()
  const opened = mockShell()
  const result = await submit({
    kind: 'open_url',
    payload: { url: 'https://docs.example.org/a' },
    reason: 'Asked in chat'
  })
  refuseProposed(result.id)
  assert.deepEqual(opened, [])
  assert.equal(getAction(result.id)?.status, 'refused')
})

test('approve opens the URL through the shell', async () => {
  freshStore()
  const opened = mockShell()
  const result = await submit({
    kind: 'open_url',
    payload: { url: 'https://example.com/brief.pdf' },
    reason: 'Asked in chat'
  })
  const done = await approve(result.id)
  assert.equal(done?.status, 'done')
  assert.equal(opened.length, 1)
  assert.equal(opened[0]?.kind, 'url')
  assert.match(opened[0]?.target ?? '', /^https:\/\/example.com\/brief\.pdf\/?$/)
  assert.equal(listProposed().length, 0)
})

test('approve opens the path through the shell', async () => {
  freshStore()
  const opened = mockShell()
  const result = await submit({
    kind: 'open_path',
    payload: { path: '/Users/me/brief.pdf' },
    reason: 'Asked in chat'
  })
  const done = await approve(result.id)
  assert.equal(done?.status, 'done')
  assert.deepEqual(opened, [{ kind: 'path', target: '/Users/me/brief.pdf' }])
})

test('javascript and other schemes are refused, not opened', async () => {
  freshStore()
  const opened = mockShell()
  const result = await submit({
    kind: 'open_url',
    payload: { url: 'javascript:alert(1)' },
    reason: 'Asked in chat'
  })
  assert.equal(result.status, 'refused')
  assert.deepEqual(opened, [])
})

test('user-asked task add still runs immediately', async () => {
  freshStore()
  const result = await submit({
    kind: 'task_add',
    payload: { title: 'Call mum', deadline: null, priority: 'medium' },
    reason: 'Asked in chat'
  })
  assert.equal(result.status, 'done')
  assert.deepEqual(
    listActive().map((task) => task.title),
    ['Call mum']
  )
})

test('approve of a cancelled action is a no-op', async () => {
  freshStore()
  const opened = mockShell()
  const result = await submit({
    kind: 'open_url',
    payload: { url: 'https://example.com' },
    reason: 'Asked in chat'
  })
  cancelProposed()
  assert.equal(await approve(result.id), null)
  assert.deepEqual(opened, [])
})
