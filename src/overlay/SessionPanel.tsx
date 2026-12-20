import { useState } from 'react'
import { X } from 'lucide-react'
import type { SessionState } from '@shared/session'
import { formatBlock } from '@shared/session'
import { Button } from '@/ui/Button'
import { IconButton } from '@/ui/IconButton'

interface Props {
  state: SessionState
  onStart: (taskId: string) => void
  onResume: (id: string) => void
  onHide: () => void
  onRemoveItem: (id: string) => void
  onAddItem: (workspaceId: string, text: string) => void
  onAccept: (workspaceId: string) => void
  onStartKit: (workspaceId: string) => void
  onOpenBrief: (workspaceId: string) => void
  onCompose: (workspaceId: string) => void
  onLinkFolder: (workspaceId: string) => void
}

const KIND_LABEL = {
  task: 'Task',
  email: 'Mail',
  event: 'Calendar',
  file: 'File',
  note: 'Note'
} as const

export function SessionPanel({
  state,
  onStart,
  onResume,
  onHide,
  onRemoveItem,
  onAddItem,
  onAccept,
  onStartKit,
  onOpenBrief,
  onCompose,
  onLinkFolder
}: Props) {
  const [draft, setDraft] = useState('')
  const view = state.view

  if (state.choose && state.choose.length > 0) {
    return (
      <section className="mx-1 rounded-inner bg-fill px-2.5 py-2 hairline" aria-label="Choose a task">
        <div className="flex items-center justify-between gap-2">
          <p className="text-body text-ink-1">Which one?</p>
          <IconButton size="sm" label="Close" onClick={onHide}>
            <X />
          </IconButton>
        </div>
        <ul className="mt-1.5 flex flex-col gap-0.5">
          {state.choose.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                onClick={() => onStart(option.id)}
                className="focus-ring w-full rounded-inner px-2 py-1.5 text-left text-body text-ink-1 hover:bg-fill-2"
              >
                {option.title}
              </button>
            </li>
          ))}
        </ul>
      </section>
    )
  }

  if (!view) {
    if (state.open.length === 0) return null
    return (
      <section className="mx-1" aria-label="Sessions">
        <div className="flex h-7 items-center px-2.5">
          <h3 className="text-small font-medium text-ink-3">Sessions</h3>
        </div>
        <ul className="flex flex-col gap-px">
          {state.open.map((session) => (
            <li key={session.id}>
              <button
                type="button"
                onClick={() => onResume(session.id)}
                className="focus-ring w-full rounded-inner px-2.5 py-1.5 text-left text-body text-ink-1 hover:bg-fill"
              >
                {session.title}
              </button>
            </li>
          ))}
        </ul>
      </section>
    )
  }

  const proposed = view.steps.filter((step) => step.status === 'proposed')

  return (
    <section className="mx-1 flex flex-col gap-2.5 pb-1" aria-label={`Session ${view.workspace.title}`}>
      <div className="flex items-start gap-2 px-1">
        <div className="min-w-0 flex-1">
          <p className="text-body font-medium text-ink-1 [overflow-wrap:anywhere]">{view.workspace.title}</p>
          {view.task?.deadline && (
            <p className="tabular mt-0.5 text-small text-ink-3">
              Due {new Date(view.task.deadline).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
            </p>
          )}
        </div>
        <Button size="sm" variant="ghost" onClick={onHide}>
          Back
        </Button>
      </div>

      <div>
        <h3 className="px-1 text-small font-medium text-ink-3">Pack</h3>
        <ul className="mt-0.5 flex flex-col gap-px">
          {view.items.map((item) => (
            <li key={item.id} className="flex items-start gap-2 rounded-inner px-2 py-1.5">
              <div className="min-w-0 flex-1">
                <p className="text-body text-ink-1 [overflow-wrap:anywhere]">{item.title}</p>
                <p className="mt-0.5 truncate text-small text-ink-3">
                  {KIND_LABEL[item.kind]}
                  {item.snippet ? ` · ${item.snippet}` : ''}
                </p>
              </div>
              <IconButton size="sm" label={`Remove ${item.title}`} onClick={() => onRemoveItem(item.id)}>
                <X />
              </IconButton>
            </li>
          ))}
        </ul>
        <form
          className="mt-1 flex items-center gap-1 rounded-inner bg-fill px-2 py-1 hairline"
          onSubmit={(event) => {
            event.preventDefault()
            const text = draft.trim()
            if (!text) return
            onAddItem(view.workspace.id, text)
            setDraft('')
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            aria-label="Add a note or file path"
            placeholder="Add a note or file path"
            className="min-w-0 flex-1 bg-transparent text-small text-ink-1 outline-none placeholder:text-ink-4"
          />
          <Button size="sm" variant="ghost" type="submit" disabled={!draft.trim()}>
            Add
          </Button>
        </form>
      </div>

      <div>
        <h3 className="px-1 text-small font-medium text-ink-3">Current truth</h3>
        {view.workspace.summary.length === 0 ? (
          <p className="px-2 py-1.5 text-small text-ink-3">Nothing quoted yet. Add a source to the pack.</p>
        ) : (
          <ul className="mt-0.5 flex flex-col gap-1.5">
            {view.workspace.summary.map((line) => (
              <li key={`${line.source}:${line.text}`} className="px-2">
                <p className="text-body text-ink-1 [overflow-wrap:anywhere]">{line.text}</p>
                <blockquote className="mt-0.5 border-l-2 border-hairline-2 pl-2 text-small text-ink-2 [overflow-wrap:anywhere]">
                  {line.quote}
                </blockquote>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="px-1 text-small font-medium text-ink-3">Plan</h3>
        {view.steps.length === 0 ? (
          <p className="px-2 py-1.5 text-small text-ink-3">No steps yet.</p>
        ) : (
          <ol className="mt-0.5 flex flex-col gap-1">
            {view.steps.map((step, index) => (
              <li key={step.id} className="px-2">
                <p className="text-body text-ink-1">
                  {index + 1}. {step.title}
                </p>
                <p className="tabular mt-0.5 text-small text-ink-3">
                  {step.estimateMin} min
                  {step.blockStart ? ` · ${formatBlock(step.blockStart, step.estimateMin)}` : ''}
                  {step.status === 'accepted' ? ' · on the list' : ''}
                </p>
              </li>
            ))}
          </ol>
        )}
        {proposed.length > 0 && (
          <div className="mt-2 px-1">
            <Button size="sm" variant="primary" onClick={() => onAccept(view.workspace.id)}>
              Accept plan
            </Button>
          </div>
        )}
      </div>

      <div>
        <h3 className="px-1 text-small font-medium text-ink-3">Start kit</h3>
        <p className="px-1 text-small text-ink-3">
          {view.workspace.folder
            ? `Writing to ${view.workspace.folder.split(/[/\\]/).filter(Boolean).pop()}`
            : 'A folder is made for this session unless you link one.'}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1 px-1">
          <Button size="sm" variant="primary" onClick={() => onStartKit(view.workspace.id)}>
            Start kit
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onOpenBrief(view.workspace.id)}>
            Open brief
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onCompose(view.workspace.id)}>
            Draft email
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onLinkFolder(view.workspace.id)}>
            Link folder
          </Button>
        </div>
      </div>
    </section>
  )
}
