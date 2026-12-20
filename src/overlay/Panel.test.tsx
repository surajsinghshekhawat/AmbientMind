import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Task } from '@shared/types'
import { inHours, makeTask } from '../dev/fixtures'
import { installMockAmbient } from '../dev/mockAmbient'
import { ToastProvider } from '@/ui/Toast'
import { App } from './App'
import { Panel, type PanelProps } from './Panel'

const NOW = new Date(2026, 10, 2, 12, 0, 0).getTime()

function Harness({ initial, ...overrides }: { initial: Task[] } & Partial<PanelProps>) {
  const [tasks, setTasks] = useState(initial)
  return (
    <ToastProvider>
      <Panel
        tasks={tasks}
        now={NOW}
        activity="idle"
        health={null}
        recurrence={[]}
        lastRun={null}
        syncIntervalMinutes={15}
        maxVisible={7}
        shortcuts={[]}
        onTasks={setTasks}
        onRecurrence={() => {}}
        onCollapse={() => {}}
        onRecheckHealth={() => {}}
        onConnectGoogle={() => {}}
        {...overrides}
      />
    </ToastProvider>
  )
}

function setup(tasks: Task[], overrides: Partial<PanelProps> = {}) {
  const mock = installMockAmbient({ tasks })
  render(<Harness initial={tasks} {...overrides} />)
  const panel = screen.getByRole('region', { name: 'Tasks' })
  return { mock, panel }
}

const flush = () => act(async () => {})

describe('Panel', () => {
  it('groups tasks into Now and Later and says how many are due', () => {
    setup([
      makeTask({ title: 'Overdue thing', deadline: inHours(-2, NOW) }),
      makeTask({ title: 'Someday thing' })
    ])
    expect(screen.getByRole('heading', { name: 'Now' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Later' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('1 due today')
  })

  it('completes the selected task from the keyboard and undoes with ⌘Z', async () => {
    const first = makeTask({ title: 'First', deadline: inHours(1, NOW) })
    const second = makeTask({ title: 'Second', deadline: inHours(30, NOW) })
    const { mock, panel } = setup([first, second])

    fireEvent.keyDown(panel, { key: ' ' })
    await flush()
    expect(mock.state.tasks.find((t) => t.id === first.id)?.status).toBe('done')
    expect(screen.getByText('Completed “First”')).toBeTruthy()
    // Selection moves on, so a second Space acts on the next task.
    expect(document.getElementById(`row-${second.id}`)?.getAttribute('aria-current')).toBe('true')

    fireEvent.keyDown(panel, { key: 'z', metaKey: true })
    await flush()
    expect(mock.state.tasks.find((t) => t.id === first.id)?.status).toBe('pending')
  })

  it('moves with j and k, and deletes with undo', async () => {
    const a = makeTask({ title: 'A', deadline: inHours(1, NOW) })
    const b = makeTask({ title: 'B', deadline: inHours(2, NOW) })
    const { mock, panel } = setup([a, b])

    fireEvent.keyDown(panel, { key: 'j' })
    expect(document.getElementById(`row-${b.id}`)?.getAttribute('aria-current')).toBe('true')
    fireEvent.keyDown(panel, { key: 'k' })
    expect(document.getElementById(`row-${a.id}`)?.getAttribute('aria-current')).toBe('true')

    fireEvent.keyDown(panel, { key: 'Delete' })
    await flush()
    expect(mock.state.tasks.find((t) => t.id === a.id)?.status).toBe('deleted')
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await flush()
    expect(mock.state.tasks.find((t) => t.id === a.id)?.status).toBe('pending')
  })

  it('opens details with Enter, showing the quote and a link to the source', () => {
    const task = makeTask({
      title: 'Reply to Priya',
      source: 'gmail',
      deadline: inHours(2, NOW),
      sourceUrl: 'https://mail.google.com/mail/u/0/#all/1',
      evidence: 'Can you reply by noon?'
    })
    const { panel } = setup([task])
    fireEvent.keyDown(panel, { key: 'Enter' })
    expect(screen.getByText('Can you reply by noon?')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Open in Gmail/ }).getAttribute('href')).toBe(task.sourceUrl)
  })

  it('snoozes from the keyboard with s, then a choice', async () => {
    const task = makeTask({ title: 'Snooze me', deadline: inHours(2, NOW) })
    const { mock, panel } = setup([task])
    fireEvent.keyDown(panel, { key: 's' })
    const group = screen.getByRole('group', { name: 'Snooze until' })
    fireEvent.click(within(group).getByRole('button', { name: '1 hour' }))
    await flush()
    expect(mock.state.tasks[0]?.status).toBe('snoozed')
    expect(screen.getByText(/Snoozed until/)).toBeTruthy()
  })

  it('accepts a suggestion with Space', async () => {
    const task = makeTask({ title: 'Send the W-9', status: 'suggested', confidence: 0.9 })
    const { mock, panel } = setup([task])
    expect(screen.getByText(/High confidence/)).toBeTruthy()
    fireEvent.keyDown(panel, { key: ' ' })
    await flush()
    expect(mock.state.tasks[0]?.status).toBe('pending')
  })

  it('shows why an unverified sender is not trusted', () => {
    setup([
      makeTask({
        title: 'Download waybill and confirm delivery',
        status: 'suggested',
        authority: 'blocked',
        authorityReasons: ['Claims to be DHL, but the address is service@service.com']
      })
    ])
    expect(screen.getByText('Not a trusted sender')).toBeTruthy()
    fireEvent.click(screen.getByText('Download waybill and confirm delivery'))
    expect(screen.getByText(/Claims to be DHL/)).toBeTruthy()
  })

  it('shows a dry-run card and Approve confirms the open', async () => {
    const onCollapse = vi.fn()
    const mock = installMockAmbient({
      tasks: [makeTask({ title: 'T', deadline: inHours(1, NOW) })],
      proposed: [
        {
          id: 'open-1',
          kind: 'open_url',
          riskTier: 'ask',
          preview: 'I will open example.com',
          reason: 'Asked in chat',
          status: 'proposed'
        }
      ]
    })
    render(<Harness initial={mock.state.tasks} onCollapse={onCollapse} />)
    await flush()
    expect(screen.getByText('I will open example.com')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    await flush()
    expect(mock.calls.some((c) => c.method === 'actions.approve' && c.args[0] === 'open-1')).toBe(true)
  })

  it('Reject and Esc drop a proposed open without collapsing', async () => {
    const onCollapse = vi.fn()
    const mock = installMockAmbient({
      tasks: [makeTask({ title: 'T', deadline: inHours(1, NOW) })],
      proposed: [
        {
          id: 'open-1',
          kind: 'open_url',
          riskTier: 'ask',
          preview: 'I will open example.com',
          reason: 'Asked in chat',
          status: 'proposed'
        }
      ]
    })
    render(<Harness initial={mock.state.tasks} onCollapse={onCollapse} />)
    await flush()
    const panel = screen.getByRole('region', { name: 'Tasks' })
    fireEvent.keyDown(panel, { key: 'Escape' })
    await flush()
    expect(mock.calls.some((c) => c.method === 'actions.cancelProposed')).toBe(true)
    expect(onCollapse).not.toHaveBeenCalled()
    expect(screen.queryByText('I will open example.com')).toBeNull()
  })

  it('Esc closes details first, then collapses', () => {
    const onCollapse = vi.fn()
    const { panel } = setup([makeTask({ title: 'T', deadline: inHours(1, NOW) })], { onCollapse })
    fireEvent.keyDown(panel, { key: 'Enter' })
    fireEvent.keyDown(panel, { key: 'Escape' })
    expect(onCollapse).not.toHaveBeenCalled()
    fireEvent.keyDown(panel, { key: 'Escape' })
    expect(onCollapse).toHaveBeenCalledOnce()
  })

  it('filters with search and says when nothing matches', () => {
    const { panel } = setup([makeTask({ title: 'Invoice Acme' }), makeTask({ title: 'Call mum' })])
    fireEvent.keyDown(panel, { key: '/' })
    fireEvent.change(screen.getByRole('textbox', { name: 'Search tasks' }), { target: { value: 'acme' } })
    expect(screen.queryByText('Call mum')).toBeNull()
    expect(screen.getByText('Invoice Acme')).toBeTruthy()
    fireEvent.change(screen.getByRole('textbox', { name: 'Search tasks' }), { target: { value: 'zzz' } })
    expect(screen.getByText('Nothing matches “zzz”.')).toBeTruthy()
  })

  it('says all clear when nothing is open', () => {
    setup([])
    expect(screen.getByRole('status').textContent).toBe('All clear.')
  })

  it('shows today’s briefing on demand, in study-mode tone', async () => {
    setup([makeTask({ title: 'DBMS assignment', deadline: inHours(2, NOW) })])
    fireEvent.click(screen.getByRole('button', { name: 'Today' }))
    await flush()
    expect(screen.getByRole('region', { name: 'Today’s briefing' })).toBeTruthy()
    expect(screen.getByText('Due today')).toBeTruthy()
    expect(screen.getByText(/won.t complete the work/i)).toBeTruthy()
  })

  it('undo last is in the header and ⌘Z undoes when there is no toast', async () => {
    const mock = installMockAmbient({
      tasks: [makeTask({ title: 'Call mum', deadline: inHours(1, NOW) })],
      lastReversible: {
        id: 'act-1',
        kind: 'task_add',
        riskTier: 'auto',
        preview: 'I will add “Call mum”',
        reason: 'Asked in chat',
        status: 'done'
      }
    })
    render(<Harness initial={mock.state.tasks} />)
    await flush()
    fireEvent.click(screen.getByRole('button', { name: 'Undo last' }))
    await flush()
    expect(mock.calls.some((c) => c.method === 'actions.undoLast')).toBe(true)
  })

  it('Help on a task opens a session in the overlay', async () => {
    const task = makeTask({ title: 'DBMS assignment', deadline: inHours(2, NOW) })
    const { mock, panel } = setup([task])
    await flush()
    fireEvent.keyDown(panel, { key: 'Enter' })
    fireEvent.click(screen.getByRole('button', { name: 'Help' }))
    await flush()
    expect(mock.calls.some((c) => c.method === 'session.start' && c.args[0] === task.id)).toBe(true)
    expect(screen.getByRole('region', { name: 'Session DBMS assignment' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Now' })).toBeNull()
  })

  it('asks which task when two match, and Esc hides the picker without collapsing', async () => {
    const onCollapse = vi.fn()
    const a = makeTask({ title: 'DBMS assignment', deadline: inHours(2, NOW) })
    const b = makeTask({ title: 'DBMS lab', deadline: inHours(3, NOW) })
    const mock = installMockAmbient({
      tasks: [a, b],
      session: {
        view: null,
        choose: [
          { id: a.id, title: a.title, deadline: a.deadline },
          { id: b.id, title: b.title, deadline: b.deadline }
        ],
        open: []
      }
    })
    render(<Harness initial={mock.state.tasks} onCollapse={onCollapse} />)
    await flush()
    expect(screen.getByRole('region', { name: 'Choose a task' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'DBMS assignment' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Now' })).toBeNull()
    fireEvent.keyDown(screen.getByRole('region', { name: 'Tasks' }), { key: 'Escape' })
    await flush()
    expect(mock.calls.some((c) => c.method === 'session.hide')).toBe(true)
    expect(onCollapse).not.toHaveBeenCalled()
  })

  it('Start kit, Open brief and Draft email are in the session panel', async () => {
    const task = makeTask({ title: 'DBMS assignment', deadline: inHours(2, NOW) })
    const mock = installMockAmbient({
      tasks: [task],
      session: {
        view: {
          workspace: {
            id: 'ws-1',
            title: 'DBMS assignment',
            kind: 'assignment',
            taskId: task.id,
            folder: '/Users/me/DBMS',
            status: 'open',
            summary: [],
            createdAt: new Date(NOW).toISOString(),
            updatedAt: new Date(NOW).toISOString()
          },
          items: [],
          steps: [],
          task: { id: task.id, title: task.title, deadline: task.deadline }
        },
        choose: null,
        open: [{ id: 'ws-1', title: 'DBMS assignment' }]
      }
    })
    render(<Harness initial={mock.state.tasks} />)
    await flush()
    expect(screen.getByText('Writing to DBMS')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Start kit' }))
    fireEvent.click(screen.getByRole('button', { name: 'Open brief' }))
    fireEvent.click(screen.getByRole('button', { name: 'Draft email' }))
    await flush()
    expect(mock.calls.some((c) => c.method === 'session.startKit' && c.args[0] === 'ws-1')).toBe(true)
    expect(mock.calls.some((c) => c.method === 'session.openBrief' && c.args[0] === 'ws-1')).toBe(true)
    expect(mock.calls.some((c) => c.method === 'session.compose' && c.args[0] === 'ws-1')).toBe(true)
  })

  it('resumes a session by title', async () => {
    const mock = installMockAmbient({
      tasks: [makeTask({ title: 'Other', deadline: inHours(2, NOW) })],
      session: { view: null, choose: null, open: [{ id: 'ws-1', title: 'DBMS assignment' }] }
    })
    render(<Harness initial={mock.state.tasks} />)
    await flush()
    fireEvent.click(screen.getByRole('button', { name: 'DBMS assignment' }))
    await flush()
    expect(mock.calls.some((c) => c.method === 'session.resume' && c.args[0] === 'ws-1')).toBe(true)
    expect(screen.getByRole('region', { name: 'Session DBMS assignment' })).toBeTruthy()
  })
})

describe('Overlay app', () => {
  it('shows the orb with a peek of the next task, and expands on click', async () => {
    const mock = installMockAmbient({ tasks: [makeTask({ title: 'Reply to Priya', deadline: inHours(2, Date.now()) })] })
    render(<App />)
    await flush()
    const orb = screen.getByRole('button', { name: /^AmbientMind(, .+)?: Reply to Priya · in 2h/ })
    fireEvent.click(orb)
    await flush()
    expect(mock.calls.some((c) => c.method === 'setOverlayExpanded' && c.args[0] === true)).toBe(true)
    expect(screen.getByRole('region', { name: 'Tasks' })).toBeTruthy()
  })
})
