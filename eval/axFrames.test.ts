import assert from 'node:assert/strict'
import test from 'node:test'
import { matchAxFrame, parseAxFrames, parseAxFramesResult, parseScreenHelp } from '../shared/axFrames'
import { buildScreenExplainPrompt } from '../prompts/screenHelp'
import { isScreenCaptureIntent } from '../shared/voiceIntent'

const exportBtn = {
  role: 'AXButton',
  label: 'Export',
  frame: { x: 120, y: 40, width: 72, height: 22 }
}
const fileMenu = {
  role: 'AXMenuButton',
  label: 'File',
  frame: { x: 8, y: 4, width: 40, height: 20 }
}
const exportPdf = {
  role: 'AXButton',
  label: 'Export PDF',
  frame: { x: 400, y: 80, width: 96, height: 24 }
}
const chrome = {
  role: 'AXStaticText',
  label: 'Export',
  frame: { x: 0, y: 0, width: 800, height: 600 }
}

test('parseAxFrames keeps labelled frames and drops junk', () => {
  const frames = parseAxFrames({
    frames: [
      exportBtn,
      fileMenu,
      { role: 'AXButton', label: '  ', frame: { x: 1, y: 1, width: 10, height: 10 } },
      { role: 'AXButton', label: 'Save', frame: { x: 1, y: 1, width: 0, height: 10 } },
      null,
      'nope'
    ]
  })
  assert.deepEqual(
    frames.map((frame) => frame.label),
    ['Export', 'File']
  )
  assert.equal(frames[1]?.role, 'AXMenuButton')
})

test('parseAxFramesResult records exclusion and quiet', () => {
  const result = parseAxFramesResult({
    app: 'Keynote',
    bundleId: 'com.apple.Keynote',
    pid: 12,
    excluded: false,
    axTrusted: true,
    quiet: true,
    frames: []
  })
  assert.equal(result?.quiet, true)
  assert.equal(result?.frames.length, 0)
  assert.equal(parseAxFramesResult(null), null)
})

test('where-is queries extract the control name', () => {
  assert.deepEqual(parseScreenHelp('where is Export?'), { kind: 'point', query: 'Export' })
  assert.deepEqual(parseScreenHelp('Where is the Export button'), { kind: 'point', query: 'Export' })
  assert.deepEqual(parseScreenHelp('point to Save'), { kind: 'point', query: 'Save' })
  assert.deepEqual(parseScreenHelp('show me the File menu'), { kind: 'point', query: 'File' })
  assert.deepEqual(parseScreenHelp('find Share'), { kind: 'point', query: 'Share' })
  assert.deepEqual(parseScreenHelp('where is Export on my screen?'), { kind: 'point', query: 'Export' })
})

test('error questions are explain, capture phrasing is not', () => {
  assert.deepEqual(parseScreenHelp('what does this error mean?'), { kind: 'explain' })
  assert.deepEqual(parseScreenHelp('explain this warning'), { kind: 'explain' })
  assert.deepEqual(parseScreenHelp("what's on my screen"), { kind: 'explain' })
  assert.deepEqual(parseScreenHelp("tell me what's on my screen"), { kind: 'explain' })
  assert.equal(parseScreenHelp('what does this mean'), null)
  assert.equal(parseScreenHelp('buy milk tomorrow'), null)
  assert.equal(isScreenCaptureIntent("what's on my screen"), false)
  assert.equal(isScreenCaptureIntent("add what's on my screen"), true)
})

test('matchAxFrame prefers the named button over a matching static label', () => {
  const hit = matchAxFrame('Export', [chrome, exportBtn, exportPdf])
  assert.equal(hit?.label, 'Export')
  assert.equal(hit?.role, 'AXButton')
  assert.equal(matchAxFrame('Export PDF', [exportBtn, exportPdf])?.label, 'Export PDF')
  assert.equal(matchAxFrame('Share', [exportBtn, fileMenu]), null)
})

test('the explain prompt quotes window text and forbids clicking', () => {
  const { system, user } = buildScreenExplainPrompt({
    userName: 'Suraj',
    windowTitle: 'Mail',
    screenText: 'The certificate is invalid.'
  })
  assert.match(system, /do not offer to click/i)
  assert.match(user, /The certificate is invalid/)
  assert.match(user, /Mail/)
  assert.ok(!/\{\w+\}/.test(system + user), 'no unfilled placeholders')
})
