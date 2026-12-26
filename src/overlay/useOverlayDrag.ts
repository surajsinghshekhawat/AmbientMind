import type { PointerEvent as ReactPointerEvent } from 'react'

const THRESHOLD_PX = 4

type Drag = {
  pointer: number
  /** Grab point inside the window, so the orb stays under the finger. */
  offsetX: number
  offsetY: number
  startX: number
  startY: number
  moved: boolean
}

/** One overlay window, so one in-flight drag. Not React state: moving must not re-render. */
let drag: Drag | null = null
let suppressClick = false

/** True once after a drag, so the click that follows pointer-up does not also open the panel. */
export function consumeDragClick(): boolean {
  if (!suppressClick) return false
  suppressClick = false
  return true
}

/**
 * Click vs drag on the overlay. A small move is still a click (open/collapse);
 * past the threshold the window follows the pointer and the click is skipped.
 */
export function overlayDragHandlers(onClick?: () => void) {
  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return
    const blocking = (event.target as HTMLElement).closest('button, input, a, [role="button"]')
    if (blocking && blocking !== event.currentTarget) return
    drag = {
      pointer: event.pointerId,
      offsetX: event.clientX,
      offsetY: event.clientY,
      startX: event.screenX,
      startY: event.screenY,
      moved: false
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (!drag || event.pointerId !== drag.pointer) return
    const dx = event.screenX - drag.startX
    const dy = event.screenY - drag.startY
    if (!drag.moved && dx * dx + dy * dy < THRESHOLD_PX * THRESHOLD_PX) return
    drag.moved = true
    event.preventDefault()
    void window.ambient.moveOverlay(event.screenX - drag.offsetX, event.screenY - drag.offsetY)
  }

  const finish = (event: ReactPointerEvent<HTMLElement>) => {
    if (!drag || event.pointerId !== drag.pointer) return
    const moved = drag.moved
    drag = null
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // Capture was already released (pointer left the window).
    }
    if (moved) {
      suppressClick = true
      void window.ambient.endOverlayMove()
      return
    }
    onClick?.()
  }

  return { onPointerDown, onPointerMove, onPointerUp: finish, onPointerCancel: finish }
}
