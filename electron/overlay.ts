import { join } from 'node:path'
import { app, BrowserWindow, screen, type Display, type Rectangle } from 'electron'
import { IPC } from '@shared/ipc'
import { overlayBounds, PANEL_START_HEIGHT } from '@shared/overlayGeometry'
import { DEFAULT_CONFIG, type Config } from '@shared/types'
import { rendererDevUrl } from './devHooks'
import { overlayWindowOptions, prepareOverlay, shapesOverlay } from './platform'

let overlayWindow: BrowserWindow | null = null
/** Starts as a corner circle; click expands the task list. */
let expanded = false
let onCollapse: (() => void) | null = null
let currentConfig: Config = DEFAULT_CONFIG
/** The display the overlay lives on; it moves to the cursor's display when opened. */
let displayId: number | null = null
let quitting = false
/** Reported by the renderer: the panel is exactly as tall as its content. */
let panelHeight = PANEL_START_HEIGHT
/** Last dragged top-left, in screen pixels. Null means use the configured corner. */
let liveAnchor: { x: number; y: number } | null = null

function cursorDisplay(): Display {
  return screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
}

function currentDisplay(followCursor: boolean): Display {
  const kept = followCursor ? undefined : screen.getAllDisplays().find((d) => d.id === displayId)
  const display = kept ?? cursorDisplay()
  displayId = display.id
  return display
}

function configAnchor(config: Config): { x: number; y: number } | null {
  if (config.overlayAnchorX == null || config.overlayAnchorY == null) return null
  return { x: config.overlayAnchorX, y: config.overlayAnchorY }
}

function currentAnchor() {
  return liveAnchor ?? configAnchor(currentConfig)
}

function boundsFor(followCursor = false) {
  const anchor = currentAnchor()
  return overlayBounds({
    workArea: currentDisplay(followCursor && !anchor).workArea,
    corner: currentConfig.overlayCorner,
    width: currentConfig.overlayWidth,
    expanded,
    contentHeight: panelHeight,
    anchor
  })
}

/** Scanline circle so DWM cannot fill the square corners of the HWND. */
function circleShape(size: number): Rectangle[] {
  const r = size / 2
  const rects: Rectangle[] = []
  for (let y = 0; y < size; y++) {
    const dy = y + 0.5 - r
    const half = Math.sqrt(Math.max(0, r * r - dy * dy))
    const x = Math.round(r - half)
    const width = Math.max(1, Math.round(2 * half))
    rects.push({ x, y, width, height: 1 })
  }
  return rects
}

function applyWindowShape() {
  if (!overlayWindow || !shapesOverlay) return
  if (expanded) {
    overlayWindow.setShape([])
    return
  }
  const { width, height } = overlayWindow.getBounds()
  overlayWindow.setShape(circleShape(Math.min(width, height)))
}

export function createOverlayWindow(config: Config = DEFAULT_CONFIG): BrowserWindow {
  currentConfig = config
  overlayWindow = new BrowserWindow({
    ...boundsFor(true),
    ...overlayWindowOptions,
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

  prepareOverlay(overlayWindow)
  overlayWindow.setBackgroundColor('#00000000')
  overlayWindow.setHasShadow(false)
  overlayWindow.removeMenu()
  overlayWindow.setMenuBarVisibility(false)
  applyWindowShape()

  if (rendererDevUrl) {
    void overlayWindow.loadURL(`${rendererDevUrl}/overlay/index.html`)
  } else {
    void overlayWindow.loadFile(join(__dirname, '../renderer/overlay/index.html'))
  }

  // The overlay is the app: nothing but quitting may close it. It has to stay
  // closable, though, because macOS cancels a quit when a window refuses.
  overlayWindow.on('close', (event) => {
    if (!quitting) event.preventDefault()
  })
  overlayWindow.on('closed', () => {
    overlayWindow = null
  })
  overlayWindow.webContents.on('console-message', (event) => {
    if (event.level === 'error' || event.level === 'warning') console.error('[overlay:page]', event.message)
  })
  overlayWindow.webContents.on('did-fail-load', (_event, code, desc, url) => {
    console.error('[overlay:fail]', code, desc, url)
  })
  overlayWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('[overlay:gone]', details.reason, details.exitCode)
  })
  overlayWindow.webContents.on('did-finish-load', () => {
    applyWindowShape()
    const win = overlayWindow
    if (!win) return
    win.showInactive()
    console.log(
      '[overlay]',
      JSON.stringify({
        url: win.webContents.getURL(),
        visible: win.isVisible(),
        opacity: win.getOpacity(),
        bounds: win.getBounds(),
        displays: screen.getAllDisplays().map((d) => ({
          id: d.id,
          bounds: d.bounds,
          workArea: d.workArea
        }))
      })
    )
    if (process.env.AMBIENTMIND_DUMP_OVERLAY === '1') {
      setTimeout(() => {
        void win.webContents.capturePage().then((image) => {
          const { mkdirSync, writeFileSync } = require('node:fs') as typeof import('node:fs')
          const out = join(app.getAppPath(), '.local', 'shots', 'live-orb.png')
          mkdirSync(join(app.getAppPath(), '.local', 'shots'), { recursive: true })
          writeFileSync(out, image.toPNG())
          console.log('[overlay] wrote', out, image.getSize(), 'bounds', win.getBounds())
        })
      }, 1200)
    }
  })

  screen.on('display-metrics-changed', () => reposition())
  screen.on('display-added', () => reposition())
  screen.on('display-removed', () => reposition())

  return overlayWindow
}

app.on('before-quit', () => {
  quitting = true
})

function reposition(followCursor = false) {
  overlayWindow?.setBounds(boundsFor(followCursor))
  applyWindowShape()
}

export function applyOverlayConfig(config: Config) {
  currentConfig = config
  liveAnchor = configAnchor(config)
  reposition()
}

/** Live-drag: `x`,`y` are the window's top-left in screen pixels. */
export function moveOverlayWindow(x: number, y: number) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return
  liveAnchor = { x, y }
  displayId = screen.getDisplayNearestPoint({ x, y }).id
  overlayWindow?.setBounds(boundsFor(false))
  applyWindowShape()
}

export function overlayScreenPosition() {
  const bounds = overlayWindow?.getBounds()
  return bounds ? { x: bounds.x, y: bounds.y } : null
}

/** Esc on a dry-run card is handled in the renderer; collapsing the overlay also cancels. */
export function setOnOverlayCollapse(fn: (() => void) | null) {
  onCollapse = fn
}

export function setOverlayExpanded(next: boolean) {
  const collapsing = expanded && !next
  if (next !== expanded) {
    expanded = next
    // Tray/shortcut expand follows the cursor unless the orb was dragged somewhere.
    reposition(next && !currentAnchor())
  }
  if (collapsing) onCollapse?.()
  applyFocus()
  overlayWindow?.webContents.send(IPC.OverlayExpandedChanged, expanded)
}

/**
 * The open panel takes keys so rows can be driven and edited from the
 * keyboard; the orb never does, so it cannot steal focus from your work.
 */
function applyFocus() {
  if (!overlayWindow) return
  overlayWindow.setFocusable(expanded)
  if (expanded) overlayWindow.focus()
  else overlayWindow.blur()
}

export function setPanelHeight(height: number) {
  if (!Number.isFinite(height) || height <= 0) return
  const next = Math.ceil(height)
  if (next === panelHeight) return
  panelHeight = next
  if (expanded) reposition()
}

export function isOverlayExpanded() {
  return expanded
}

export function getOverlayWindow() {
  return overlayWindow
}
