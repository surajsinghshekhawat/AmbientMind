import { join } from 'node:path'
import { BrowserWindow } from 'electron'
import { IPC } from '@shared/ipc'
import { rendererDevUrl } from './devHooks'

let wakeWindow: BrowserWindow | null = null
let wantListen = false

function sendListen(): void {
  const win = wakeWindow
  if (!win || win.isDestroyed() || win.webContents.isLoading()) return
  win.webContents.send(IPC.WakeListen, wantListen)
}

export function createWakeWindow(): BrowserWindow {
  wakeWindow = new BrowserWindow({
    width: 40,
    height: 40,
    show: false,
    skipTaskbar: true,
    focusable: false,
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  })
  if (rendererDevUrl) {
    void wakeWindow.loadURL(`${rendererDevUrl}/wake/index.html`)
  } else {
    void wakeWindow.loadFile(join(__dirname, '../renderer/wake/index.html'))
  }
  wakeWindow.webContents.on('did-finish-load', () => sendListen())
  wakeWindow.on('closed', () => {
    wakeWindow = null
  })
  return wakeWindow
}

export function setWakeWindowListening(on: boolean): void {
  wantListen = on
  sendListen()
}

export function getWakeWindow(): BrowserWindow | null {
  return wakeWindow
}
