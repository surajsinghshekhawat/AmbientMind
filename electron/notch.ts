import { join } from 'node:path'
import { BrowserWindow, screen } from 'electron'
import { IPC } from '@shared/ipc'
import { HIDDEN_NOTCH, type NotchState } from '@shared/notch'
import { rendererDevUrl } from './devHooks'
import { prepareQuickAdd } from './platform'

const WIDTH = 460
const START_HEIGHT = 72

let notchWindow: BrowserWindow | null = null
let height = START_HEIGHT
let state: NotchState = HIDDEN_NOTCH

function place(): void {
  const win = notchWindow
  if (!win || win.isDestroyed()) return
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  const { x, y, width } = display.bounds
  win.setBounds({
    x: Math.round(x + (width - WIDTH) / 2),
    y,
    width: WIDTH,
    height
  })
}

function send(): void {
  const win = notchWindow
  if (!win || win.isDestroyed() || win.webContents.isLoading()) return
  win.webContents.send(IPC.NotchState, state)
}

export function createNotchWindow(): BrowserWindow {
  notchWindow = new BrowserWindow({
    width: WIDTH,
    height: START_HEIGHT,
    show: false,
    transparent: true,
    frame: false,
    hasShadow: false,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    skipTaskbar: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    focusable: false,
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  })
  prepareQuickAdd(notchWindow)
  notchWindow.setAlwaysOnTop(true, 'screen-saver')
  notchWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  if (rendererDevUrl) {
    void notchWindow.loadURL(`${rendererDevUrl}/notch/index.html`)
  } else {
    void notchWindow.loadFile(join(__dirname, '../renderer/notch/index.html'))
  }
  notchWindow.webContents.on('did-finish-load', () => send())
  notchWindow.on('closed', () => {
    notchWindow = null
  })
  return notchWindow
}

export function setNotchState(next: NotchState): void {
  state = next
  const win = notchWindow
  if (!win || win.isDestroyed()) return
  if (next.phase === 'hidden') {
    win.hide()
    send()
    return
  }
  place()
  if (!win.isVisible()) win.showInactive()
  send()
}

export function setNotchHeight(next: number): void {
  if (!Number.isFinite(next) || next <= 0) return
  height = Math.min(220, Math.max(START_HEIGHT, Math.ceil(next)))
  if (state.phase !== 'hidden') place()
}

export function getNotchWindow(): BrowserWindow | null {
  return notchWindow
}
