import { skipLine, SKIP_REASON_LABEL, type SkipEntry } from '@shared/skipLog'

export function SkipList({ skips }: { skips: SkipEntry[] }) {
  if (skips.length === 0) return null
  return (
    <section className="mx-1 rounded-inner bg-fill px-2.5 py-2 hairline" aria-label="Why wasn’t this added">
      <p className="text-small font-medium text-ink-3">Why wasn’t this added?</p>
      <ul className="mt-1.5 flex flex-col gap-1.5">
        {skips.slice(0, 8).map((entry) => (
          <li key={entry.id}>
            <p className="text-body text-ink-1 [overflow-wrap:anywhere]">{entry.subject.trim() || '(no subject)'}</p>
            <p className="mt-0.5 text-small text-ink-3">
              {SKIP_REASON_LABEL[entry.reason]}
              {entry.detail ? ` · ${entry.detail}` : ''}
            </p>
          </li>
        ))}
      </ul>
      <p className="sr-only">{skips.slice(0, 8).map(skipLine).join(' ')}</p>
    </section>
  )
}
