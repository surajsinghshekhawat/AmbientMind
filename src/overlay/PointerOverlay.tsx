import type { GuidePointer } from '@shared/axFrames'
import { cn } from '@/ui/cn'

interface Props {
  target: GuidePointer | null
}

/**
 * Guide mode: a glass nameplate on a ring around one control. The overlay
 * is paint only — pointer-events none, no buttons, never a click.
 */
export function PointerOverlay({ target }: Props) {
  if (!target) return null
  const { frame, label } = target
  const nameTop = frame.y - 28 < 8 ? frame.y + frame.height + 6 : frame.y - 28
  return (
    <div className="pointer-events-none h-full w-full" data-guide-pointer>
      <div
        className="absolute rounded-control"
        style={{
          left: frame.x,
          top: frame.y,
          width: Math.max(frame.width, 8),
          height: Math.max(frame.height, 8),
          boxShadow: '0 0 0 2px var(--accent), 0 0 0 6px color-mix(in oklch, var(--accent) 28%, transparent)'
        }}
      />
      <p
        role="status"
        className={cn(
          'glass absolute max-w-[240px] truncate px-2.5 py-1 text-small text-ink-1 animate-fade'
        )}
        style={{ left: frame.x, top: nameTop }}
      >
        {label}
      </p>
    </div>
  )
}
