import type { ActionPreview } from '@shared/actions'
import { Button } from '@/ui/Button'

interface Props {
  actions: ActionPreview[]
  onApprove: (id: string) => void
  onReject: (id: string) => void
}

export function DryRunCard({ actions, onApprove, onReject }: Props) {
  if (actions.length === 0) return null
  return (
    <div className="mx-1 flex flex-col gap-1.5" role="region" aria-label="Proposed action">
      {actions.map((action) => (
        <div key={action.id} className="flex items-start gap-2.5 rounded-inner bg-fill px-2.5 py-2 hairline">
          <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent" />
          <div className="min-w-0 flex-1">
            <p className="text-body text-ink-1">{action.preview}</p>
            <p className="mt-0.5 text-small text-ink-3">Nothing happens until you approve.</p>
          </div>
          <div className="-my-0.5 flex shrink-0 items-center gap-0.5">
            <Button size="sm" variant="primary" onClick={() => onApprove(action.id)}>
              Approve
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onReject(action.id)}>
              Reject
            </Button>
          </div>
        </div>
      ))}
    </div>
  )
}
