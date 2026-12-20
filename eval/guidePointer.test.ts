import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

const ROOT = join(__dirname, '..')

function source(rel: string) {
  return readFileSync(join(ROOT, rel), 'utf8')
}

const CLICK = /\bsendInputEvent\s*\(|\bmouseClick\s*\(|require\(['"]robot|from ['"]@nut-tree|CGEventCreateMouse|HIDPostEvent/

test('the pointer overlay never dispatches a click', () => {
  const pointer = source('electron/pointer.ts')
  assert.match(pointer, /GUIDE_CLICKS = false/)
  assert.match(pointer, /setIgnoreMouseEvents\(true/)
  assert.doesNotMatch(pointer, CLICK)
  assert.doesNotMatch(source('src/overlay/PointerOverlay.tsx'), /onClick|onMouseDown|onPointerDown/)
  assert.match(source('src/overlay/PointerOverlay.tsx'), /pointer-events-none/)
  assert.doesNotMatch(source('electron/services/screenHelp.ts'), CLICK)
})

test('ax.frames is a helper method and stays off in QA', () => {
  assert.match(source('native/mac-helper/Sources/Helper/Protocol.swift'), /"ax\.frames"/)
  assert.match(source('native/mac-helper/Sources/Helper/QA.swift'), /"ax\.frames"/)
  assert.match(source('native/mac-helper/Sources/Helper/Context.swift'), /FrameWalk/)
  assert.match(source('native/mac-helper/Sources/Helper/Context.swift'), /seconds: 1\.5/)
})
