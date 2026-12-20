import type { DailyBriefing } from '@shared/briefing'

export function BriefingCard({ briefing }: { briefing: DailyBriefing }) {
  return (
    <section className="mx-1 rounded-inner bg-fill px-2.5 py-2 hairline" aria-label="Today’s briefing">
      <p className="text-small font-medium text-ink-3">{briefing.dateLabel}</p>
      {briefing.empty ? (
        <p className="mt-1 text-body text-ink-2">Nothing due today.</p>
      ) : (
        <div className="mt-1.5 flex flex-col gap-2">
          {briefing.dueToday.length > 0 && (
            <div>
              <p className="text-small font-medium text-ink-3">Due today</p>
              <ul className="mt-0.5 flex flex-col gap-0.5">
                {briefing.dueToday.map((line) => (
                  <li key={line.title} className="text-body text-ink-1">
                    {line.title}
                    {line.when ? <span className="tabular text-ink-3"> · {line.when}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {briefing.suggestions.length > 0 && (
            <div>
              <p className="text-small font-medium text-ink-3">New suggestions</p>
              <ul className="mt-0.5 flex flex-col gap-0.5">
                {briefing.suggestions.map((line) => (
                  <li key={line.title} className="text-body text-ink-1">
                    {line.title}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {briefing.clash && <p className="text-small text-ink-2">{briefing.clash}</p>}
        </div>
      )}
      <p className="mt-2 text-small text-ink-3">{briefing.close}</p>
    </section>
  )
}
