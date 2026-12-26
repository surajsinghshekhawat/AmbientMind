import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { HIDDEN_NOTCH, type NotchState } from '@shared/notch'
import { cn } from '@/ui/cn'

const BARS = 5

function bars(level: number): number[] {
  const clamped = Math.max(0, Math.min(1, level * 8))
  return Array.from({ length: BARS }, (_, i) => {
    const wave = 0.35 + 0.65 * Math.abs(Math.sin((i + 1) * 1.7 + clamped * 6))
    return Math.max(0.18, clamped * wave)
  })
}

export function App({ initial = HIDDEN_NOTCH }: { initial?: NotchState } = {}) {
  const [state, setState] = useState<NotchState>(initial)
  const cardRef = useRef<HTMLButtonElement>(null)

  useEffect(() => window.ambient?.notch?.onState(setState), [])

  useLayoutEffect(() => {
    const card = cardRef.current
    if (!card || !window.ambient?.notch) return
    const report = () => window.ambient.notch.setHeight(Math.ceil(card.getBoundingClientRect().height) + 8)
    report()
    const observer = new ResizeObserver(report)
    observer.observe(card)
    return () => observer.disconnect()
  }, [state.phase, state.heard, state.reply])

  if (state.phase === 'hidden') return <div className="h-px" />

  const listening = state.phase === 'listening'
  const line =
    state.phase === 'result' || state.phase === 'error'
      ? state.reply
      : state.heard || (state.phase === 'working' ? 'Working…' : 'Listening…')
  const caption =
    state.phase === 'listening'
      ? state.heard
        ? 'Hearing you'
        : 'Say what you need'
      : state.phase === 'working'
        ? 'Working'
        : state.phase === 'error'
          ? 'Couldn’t do that — say another thing, or click to close'
          : 'Say another thing, or click to close'

  return (
    <div className="flex justify-center px-2 pt-0">
      <button
        type="button"
        ref={cardRef}
        aria-live="polite"
        onClick={() => window.ambient.notch.dismiss()}
        className={cn(
          'flex min-h-[72px] w-[min(460px,calc(100vw-16px))] animate-pop flex-col justify-center gap-1 rounded-t-none rounded-b-[22px] bg-black px-4 pb-3 pt-2 text-left text-white shadow-[0_10px_30px_rgb(0_0_0/0.45)]',
          state.phase === 'error' && 'shadow-[0_10px_30px_rgb(0_0_0/0.45),inset_0_-1px_0_oklch(0.67_0.21_25/0.7)]'
        )}
      >
        <p className="text-[11px] leading-[14px] tracking-[0.04em] text-white/40">AmbientMind</p>
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className={cn(
              'mt-1.5 size-2.5 shrink-0 rounded-full',
              listening ? 'bg-[oklch(0.76_0.19_150)]' : 'bg-white/35'
            )}
          />
          <p className="min-w-0 flex-1 text-[16px] leading-5 tracking-[-0.01em]">{line}</p>
          {listening && (
            <span aria-hidden className="mt-1 flex h-5 items-end gap-[3px]">
              {bars(state.level).map((value, i) => (
                <i
                  key={i}
                  className="block w-[3px] rounded-full bg-white/80 transition-[height] duration-100"
                  style={{ height: `${4 + value * 14}px` }}
                />
              ))}
            </span>
          )}
        </div>
        {state.phase === 'result' && state.heard ? (
          <p className="pl-[22px] text-[12px] leading-4 text-white/55">{`You said “${state.heard}”`}</p>
        ) : null}
        <p className="pl-[22px] text-[11px] leading-[14px] text-white/45">{caption}</p>
      </button>
    </div>
  )
}
