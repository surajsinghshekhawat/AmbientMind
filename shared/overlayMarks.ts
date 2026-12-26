import type { AxRect } from './helperProtocol'

export type OverlayShape = 'arrow' | 'box' | 'circle' | 'highlight' | 'ring'

export interface OverlayPoint {
  x: number
  y: number
}

/** Arrow sits above the control; the tip lands on the top edge. */
export function arrowToFrame(frame: AxRect): { from: OverlayPoint; to: OverlayPoint } {
  const to = { x: frame.x + frame.width / 2, y: frame.y }
  return {
    from: { x: to.x - 48, y: Math.max(8, to.y - 64) },
    to
  }
}

export function centerOf(frame: AxRect): OverlayPoint {
  return { x: frame.x + frame.width / 2, y: frame.y + frame.height / 2 }
}
