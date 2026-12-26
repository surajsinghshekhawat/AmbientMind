import { join } from 'node:path'
import { BrowserWindow, screen } from 'electron'
import type { AxRect } from '@shared/helperProtocol'
import type { GuidePointer } from '@shared/axFrames'
import type { OverlayShape } from '@shared/overlayMarks'
import { IPC } from '@shared/ipc'
import { rendererDevUrl } from './devHooks'
import { overlayWindowOptions, prepareOverlay } from './platform'

/**
 * Guide mode draws on a control. Injecting a mouse press from Guide is
 * forbidden; Drive may move the real cursor after the user asked.
 */
export const GUIDE_CLICKS = false as const

let pointerWindow: BrowserWindow | null = null
let marks: GuidePointer[] = []

function loadPointer(win: BrowserWindow) {
  if (rendererDevUrl) {
    void win.loadURL(`${rendererDevUrl}/overlay/pointer.html`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/overlay/pointer.html'))
  }
}

function ensureWindow(): BrowserWindow {
  if (pointerWindow && !pointerWindow.isDestroyed()) return pointerWindow
  pointerWindow = new BrowserWindow({
    ...overlayWindowOptions,
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    show: false,
    transparent: true,
    frame: false,
    hasShadow: false,
    backgroundColor: '#00000000',
    titleBarStyle: 'hidden',
    focusable: false,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  })
  prepareOverlay(pointerWindow)
  pointerWindow.setBackgroundColor('#00000000')
  pointerWindow.setHasShadow(false)
  pointerWindow.removeMenu()
  pointerWindow.setMenuBarVisibility(false)
  pointerWindow.setIgnoreMouseEvents(true, { forward: true })
  loadPointer(pointerWindow)
  pointerWindow.on('closed', () => {
    pointerWindow = null
  })
  return pointerWindow
}

function relativeToDisplay(frame: AxRect, origin: { x: number; y: number }): GuidePointer['frame'] {
  return {
    x: frame.x - origin.x,
    y: frame.y - origin.y,
    width: frame.width,
    height: frame.height
  }
}

function sendMarks(win: BrowserWindow) {
  const payload = marks.length ? marks : null
  const send = () => win.webContents.send(IPC.GuidePointer, payload)
  if (win.webContents.isLoading()) win.webContents.once('did-finish-load', send)
  else send()
}

export function hideGuidePointer() {
  marks = []
  if (!pointerWindow || pointerWindow.isDestroyed()) return
  pointerWindow.webContents.send(IPC.GuidePointer, null)
  pointerWindow.hide()
}

/** Draws an arrow, ring, box, circle or highlight over `frame`. Never clicks it. */
export function showGuidePointer(label: string, frame: AxRect, shape: OverlayShape = 'arrow') {
  void GUIDE_CLICKS
  const win = ensureWindow()
  const display = screen.getDisplayNearestPoint({
    x: Math.round(frame.x + frame.width / 2),
    y: Math.round(frame.y + frame.height / 2)
  })
  win.setBounds(display.bounds)
  win.setIgnoreMouseEvents(true, { forward: true })
  const target: GuidePointer = {
    label,
    frame: relativeToDisplay(frame, display.bounds),
    shape
  }
  marks = [...marks.filter((mark) => mark.label !== label || mark.shape !== shape), target]
  sendMarks(win)
  win.showInactive()
}

export function getPointerWindow() {
  return pointerWindow
}
