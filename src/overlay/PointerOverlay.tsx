import type { GuidePointer } from '@shared/axFrames'
import { arrowToFrame } from '@shared/overlayMarks'
import { cn } from '@/ui/cn'

interface Props {
  target?: GuidePointer | null
  targets?: GuidePointer[] | null
}

function marksOf({ target, targets }: Props): GuidePointer[] {
  if (targets?.length) return targets
  return target ? [target] : []
}

function GuideMark({ mark, index }: { mark: GuidePointer; index: number }) {
  const { frame, label } = mark
  const shape = mark.shape ?? 'arrow'
  const nameTop = frame.y - 28 < 8 ? frame.y + frame.height + 6 : frame.y - 28
  const arrow = arrowToFrame(frame)
  const pad = 8
  const headId = `guide-arrow-head-${index}`
  return (
    <>
      {shape === 'arrow' ? (
        <svg className="absolute inset-0 h-full w-full" data-guide-arrow>
          <defs>
            <marker id={headId} markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
              <path d="M0 0 L10 5 L0 10 Z" fill="var(--accent)" />
            </marker>
          </defs>
          <line
            x1={arrow.from.x}
            y1={arrow.from.y}
            x2={arrow.to.x}
            y2={arrow.to.y}
            stroke="var(--accent)"
            strokeWidth="3.5"
            markerEnd={`url(#${headId})`}
          />
        </svg>
      ) : null}
      {shape === 'circle' ? (
        <div
          data-guide-circle
          className="absolute rounded-full"
          style={{
            left: frame.x - pad,
            top: frame.y - pad,
            width: Math.max(frame.width, 8) + pad * 2,
            height: Math.max(frame.height, 8) + pad * 2,
            boxShadow: '0 0 0 3px var(--accent)'
          }}
        />
      ) : null}
      {shape === 'box' || shape === 'highlight' || shape === 'arrow' || shape === 'ring' ? (
        <div
          data-guide-box={shape === 'box' || shape === 'highlight' ? '' : undefined}
          className="absolute rounded-control"
          style={{
            left: frame.x,
            top: frame.y,
            width: Math.max(frame.width, 8),
            height: Math.max(frame.height, 8),
            background: shape === 'highlight' ? 'color-mix(in oklch, var(--accent) 28%, transparent)' : undefined,
            boxShadow:
              shape === 'highlight'
                ? '0 0 0 2px var(--accent)'
                : '0 0 0 2px var(--accent), 0 0 0 6px color-mix(in oklch, var(--accent) 28%, transparent)'
          }}
        />
      ) : null}
      <p
        role="status"
        className={cn('glass absolute max-w-[240px] truncate px-2.5 py-1 text-small text-ink-1 animate-fade')}
        style={{ left: frame.x, top: nameTop }}
      >
        {label}
      </p>
    </>
  )
}

/**
 * Guide mode: an arrow, ring, box, circle or highlight on named controls.
 * Paint only — pointer-events none, no buttons, never a click.
 */
export function PointerOverlay(props: Props) {
  const marks = marksOf(props)
  if (!marks.length) return null
  return (
    <div className="pointer-events-none h-full w-full" data-guide-pointer>
      {marks.map((mark, index) => (
        <GuideMark key={`${mark.label}-${mark.frame.x}-${mark.frame.y}-${index}`} mark={mark} index={index} />
      ))}
    </div>
  )
}
