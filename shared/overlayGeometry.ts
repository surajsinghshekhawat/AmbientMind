import type { OverlayCorner } from './types'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface OverlayAnchor {
  x: number
  y: number
}

export const OVERLAY_MARGIN = 16
/** The 48 px disc, its urgency arc and badge, and room to grow on hover. */
export const ORB_SIZE = 64
/** Used until the panel reports its real height. */
export const PANEL_START_HEIGHT = 160
const PANEL_MIN_HEIGHT = 96

function clamp(value: number, min: number, max: number) {
  if (max < min) return min
  return Math.min(max, Math.max(min, value))
}

/**
 * Where the overlay goes within one display's work area. A dragged `anchor` is
 * the window's top-left (the orb when collapsed). Without one, it sits in a
 * corner. The open panel is as tall as its content, capped at the work area.
 */
export function overlayBounds(options: {
  workArea: Rect
  corner: OverlayCorner
  width: number
  expanded: boolean
  contentHeight?: number
  anchor?: OverlayAnchor | null
}): Rect {
  const { workArea, corner, expanded } = options
  const { x, y, width: aw, height: ah } = workArea
  const maxHeight = ah - OVERLAY_MARGIN * 2
  const w = expanded ? Math.min(options.width, aw - OVERLAY_MARGIN * 2) : ORB_SIZE
  const h = expanded
    ? Math.min(maxHeight, Math.max(PANEL_MIN_HEIGHT, options.contentHeight ?? PANEL_START_HEIGHT))
    : ORB_SIZE

  const minX = x + OVERLAY_MARGIN
  const minY = y + OVERLAY_MARGIN
  const maxX = x + aw - w - OVERLAY_MARGIN
  const maxY = y + ah - h - OVERLAY_MARGIN

  if (options.anchor) {
    return {
      x: clamp(options.anchor.x, minX, maxX),
      y: clamp(options.anchor.y, minY, maxY),
      width: w,
      height: h
    }
  }

  return {
    x: corner.endsWith('right') ? maxX : minX,
    y: corner.startsWith('bottom') ? maxY : minY,
    width: w,
    height: h
  }
}
