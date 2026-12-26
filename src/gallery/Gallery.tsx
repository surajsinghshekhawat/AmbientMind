import { useState, type ReactNode } from 'react'
import { MessageCircle, Plus, Search, Settings } from 'lucide-react'
import { orbLook, type Activity } from '@shared/orb'
import type { ShortcutStatus } from '@shared/shortcuts'
import type { HealthReport, RecurrenceSuggestion, Task } from '@shared/types'
import {
  googleDisconnectedReport,
  inHours,
  makeTask,
  ollamaDownReport,
  sampleSuggestedTasks,
  sampleSuggestion,
  sampleTasks
} from '../dev/fixtures'
import type { ActionPreview } from '@shared/actions'
import { buildBriefing } from '@shared/briefing'
import type { SessionState } from '@shared/session'
import type { SkipEntry } from '@shared/skipLog'
import { Panel, type PanelProps } from '../overlay/Panel'
import { BriefingCard } from '../overlay/BriefingCard'
import { DryRunCard } from '../overlay/DryRunCard'
import { PointerOverlay } from '../overlay/PointerOverlay'
import { SessionPanel } from '../overlay/SessionPanel'
import { SkipList } from '../overlay/SkipList'
import { App as Chat } from '../chat/App'
import { App as QuickCapture } from '../quickadd/App'
import { App as Notch } from '../notch/App'
import { App as Onboarding, STEPS as ONBOARDING_STEPS } from '../onboarding/App'
import { App as SettingsApp, type SectionId } from '../settings/App'
import { Button } from '../ui/Button'
import { Check } from '../ui/Check'
import { IconButton } from '../ui/IconButton'
import { Kbd } from '../ui/Kbd'
import { Orb } from '../ui/Orb'
import { StatusLine } from '../ui/StatusLine'
import { ToastProvider, ToastRegion, useToast } from '../ui/Toast'

const NOW = Date.now()
const noop = () => {}
const tasks = sampleTasks(NOW)
const suggested = sampleSuggestedTasks(NOW)

const skipNow = new Date(NOW).toISOString()
const sampleSkips: SkipEntry[] = [
  {
    id: 'skip-1',
    source: 'gmail',
    sourceId: 'msg-1',
    subject: 'Your package is waiting',
    sender: 'service@service.com',
    reason: 'authority_blocked',
    detail: 'Claims to be DHL, but the address is service@service.com',
    createdAt: skipNow
  },
  {
    id: 'skip-2',
    source: 'gmail',
    sourceId: 'msg-2',
    subject: 'Weekly digest from Product Hunt',
    sender: 'hello@producthunt.com',
    reason: 'bulk',
    detail: '',
    createdAt: skipNow
  }
]

const sampleActions: ActionPreview[] = [
  {
    id: 'act-1',
    kind: 'open_url',
    riskTier: 'ask',
    preview: 'Open the Gmail thread from Priya',
    reason: 'You asked to open the source.',
    status: 'proposed'
  },
  {
    id: 'act-2',
    kind: 'create_file',
    riskTier: 'ask',
    preview: 'Write checklist.md in the Mario session folder',
    reason: 'Start kit, study mode.',
    status: 'proposed'
  }
]

const sampleSession: SessionState = {
  choose: null,
  open: [{ id: 'ws-1', title: 'CS50 Mario' }],
  view: {
    workspace: {
      id: 'ws-1',
      title: 'CS50 Mario',
      kind: 'assignment',
      taskId: 'task-mario',
      folder: '/Users/me/Courses/cs50/mario',
      status: 'open',
      summary: [
        {
          text: 'Print a right-aligned pyramid of hashes',
          quote: 'print a right-aligned pyramid of hashes',
          source: 'brief'
        },
        {
          text: 'Do not view others’ solutions',
          quote: 'do not view others’ solutions',
          source: 'honesty'
        }
      ],
      createdAt: skipNow,
      updatedAt: skipNow
    },
    items: [
      {
        id: 'item-1',
        workspaceId: 'ws-1',
        kind: 'task',
        sourceRef: null,
        title: 'Mario less',
        snippet: 'Due Friday',
        body: '',
        addedBy: 'auto',
        removed: false,
        createdAt: skipNow
      },
      {
        id: 'item-2',
        workspaceId: 'ws-1',
        kind: 'file',
        sourceRef: null,
        title: 'specification.pdf',
        snippet: 'PDF',
        body: '',
        addedBy: 'user',
        removed: false,
        createdAt: skipNow
      }
    ],
    steps: [
      {
        id: 'step-1',
        workspaceId: 'ws-1',
        title: 'Read the brief end to end',
        estimateMin: 15,
        dependsOn: [],
        due: null,
        status: 'proposed',
        taskId: null,
        calendarEventId: null,
        blockStart: null,
        blockEnd: null,
        sortOrder: 0,
        createdAt: skipNow
      },
      {
        id: 'step-2',
        workspaceId: 'ws-1',
        title: 'Sketch the pyramid yourself',
        estimateMin: 30,
        dependsOn: ['step-1'],
        due: null,
        status: 'proposed',
        taskId: null,
        calendarEventId: null,
        blockStart: null,
        blockEnd: null,
        sortOrder: 1,
        createdAt: skipNow
      }
    ],
    task: { id: 'task-mario', title: 'Mario less', deadline: inHours(48, NOW) }
  }
}

const sessionNoop = {
  onStart: noop as (taskId: string) => void,
  onResume: noop as (id: string) => void,
  onHide: noop,
  onRemoveItem: noop as (id: string) => void,
  onAddItem: noop as (workspaceId: string, text: string) => void,
  onAccept: noop as (workspaceId: string) => void,
  onStartKit: noop as (workspaceId: string) => void,
  onOpenBrief: noop as (workspaceId: string) => void,
  onCompose: noop as (workspaceId: string) => void,
  onLinkFolder: noop as (workspaceId: string) => void
}


const SHORTCUTS: ShortcutStatus[] = [
  { action: 'quickAdd', name: 'Quick add', accelerator: 'Control+Alt+Space', label: '⌃⌥Space', problem: null },
  { action: 'chat', name: 'Ask', accelerator: 'Control+Alt+C', label: '⌃⌥C', problem: null },
  { action: 'settings', name: 'Settings', accelerator: 'Control+Alt+,', label: '⌃⌥,', problem: null }
]

// The overlay floats over arbitrary wallpaper, so every state is shown on a
// dark, a light and a busy backdrop.
const BACKDROPS = [
  { name: 'Dark wallpaper', style: { background: 'linear-gradient(135deg, #1b2735 0%, #2b1f3a 100%)' } },
  { name: 'Light wallpaper', style: { background: 'linear-gradient(135deg, #f4efe4 0%, #d7e6f4 100%)' } },
  {
    name: 'Busy wallpaper',
    style: {
      background:
        'radial-gradient(circle at 20% 25%, #ffcf5c 0 18%, transparent 19%), radial-gradient(circle at 75% 30%, #ff6b6b 0 14%, transparent 15%), radial-gradient(circle at 55% 80%, #4dd0e1 0 22%, transparent 23%), repeating-linear-gradient(45deg, #ffffff 0 12px, #1f2937 12px 24px)'
    }
  }
]

function Backdrops({ children, width = 380, only }: { children: ReactNode; width?: number; only?: number[] }) {
  const shown = only ? BACKDROPS.filter((_, i) => only.includes(i)) : BACKDROPS
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }}>
      {shown.map((backdrop) => (
        <div
          key={backdrop.name}
          title={backdrop.name}
          className="flex min-h-24 items-start justify-center overflow-hidden rounded-xl p-5"
          style={backdrop.style}
        >
          <div style={{ width }}>{children}</div>
        </div>
      ))}
    </div>
  )
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function State({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div id={slug(name)} className="flex flex-col gap-2">
      <p className="text-small text-ink-3">{name}</p>
      {children}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section id={slug(title)} className="flex flex-col gap-5">
      <h2 className="text-title font-semibold text-ink-1">{title}</h2>
      {children}
    </section>
  )
}

function Swatch({ name, color }: { name: string; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="size-6 rounded-md hairline" style={{ background: `var(--${color})` }} />
      <span className="text-small text-ink-2">{name}</span>
    </div>
  )
}

function ToastDemo() {
  const toast = useToast()
  return (
    <div className="glass flex w-[380px] flex-col gap-2 p-2">
      <div className="flex gap-1">
        <Button size="sm" onClick={() => toast.show({ message: 'Completed “Renew passport”', action: { label: 'Undo', run: noop } })}>
          Show undo toast
        </Button>
        <Button size="sm" variant="ghost" onClick={() => toast.show({ message: 'Could not reach Gmail. Will retry in 5 min.', tone: 'danger' })}>
          Show error
        </Button>
      </div>
      <ToastRegion />
    </div>
  )
}

const ORB_STATES: [string, Task[], Activity, boolean][] = [
  ['Idle, nothing due', [], 'idle', false],
  ['Due within 3 days', [makeTask({ deadline: inHours(40, NOW) })], 'idle', false],
  ['Due today (badge)', [makeTask({ deadline: inHours(3, NOW) })], 'idle', false],
  ['Overdue (pulsing arc)', [makeTask({ deadline: inHours(-2, NOW) }), makeTask({ deadline: inHours(2, NOW) })], 'idle', false],
  ['Syncing', [], 'syncing', false],
  ['Reading the screen', [], 'reading', false],
  ['Listening', [], 'listening', false],
  ['Composing an answer', [], 'composing', false],
  ['Needs attention', [], 'idle', true]
]

function panelProps(overrides: Partial<PanelProps>): PanelProps {
  return {
    tasks,
    now: NOW,
    activity: 'idle',
    health: null,
    recurrence: [],
    lastRun: new Date(NOW - 3 * 60_000).toISOString(),
    syncIntervalMinutes: 15,
    maxVisible: 7,
    shortcuts: SHORTCUTS,
    onTasks: noop,
    onRecurrence: noop,
    onCollapse: noop,
    onRecheckHealth: noop,
    onConnectGoogle: noop,
    autoFocus: false,
    ...overrides
  }
}

function PanelState(overrides: Partial<PanelProps>) {
  return (
    <ToastProvider>
      <Panel {...panelProps(overrides)} />
    </ToastProvider>
  )
}

/** Interactive: complete, snooze, delete and undo all work against the mock. */
function LivePanel() {
  const [live, setLive] = useState<Task[]>([...tasks, ...suggested])
  const [recurrence, setRecurrence] = useState<RecurrenceSuggestion[]>([sampleSuggestion()])
  return (
    <ToastProvider>
      <Panel {...panelProps({ tasks: live, onTasks: setLive, recurrence, onRecurrence: setRecurrence })} />
    </ToastProvider>
  )
}

const longTasks: Task[] = [
  makeTask({
    title: 'Draft the response to legal about the indemnity clause in the renewed enterprise agreement before the call',
    deadline: inHours(5, NOW),
    source: 'gmail',
    people: ['Legal', 'Arjun']
  }),
  ...Array.from({ length: 12 }, (_, i) =>
    makeTask({ title: `Backlog item ${i + 1}`, deadline: i % 3 === 0 ? inHours(30 + i * 10, NOW) : null })
  )
]

const unhealthy: HealthReport = ollamaDownReport()

/** A window as macOS draws it: the page, plus traffic lights in the corner. */
function MacWindow({ theme, width, height, children }: { theme: 'light' | 'dark'; width: number; height: number; children: ReactNode }) {
  return (
    <div
      data-theme={theme}
      className="relative overflow-hidden rounded-[12px] shadow-[0_20px_60px_oklch(0_0_0/0.45),0_0_0_0.5px_oklch(0_0_0/0.5)]"
      style={{ width, height }}
    >
      {children}
      <div className="pointer-events-none absolute top-[18px] left-[18px] flex gap-2">
        {['#ff5f57', '#febc2e', '#28c840'].map((color) => (
          <i key={color} className="size-3 rounded-full" style={{ background: color }} />
        ))}
      </div>
    </div>
  )
}

function SettingsWindow({ section, theme }: { section: SectionId; theme: 'light' | 'dark' }) {
  return (
    <MacWindow theme={theme} width={760} height={780}>
      <SettingsApp initialSection={section} applyTheme={false} />
    </MacWindow>
  )
}

const SETTINGS_STATES: { section: SectionId; theme: 'light' | 'dark' }[] = [
  { section: 'general', theme: 'light' },
  { section: 'general', theme: 'dark' },
  { section: 'sources', theme: 'dark' },
  { section: 'ai', theme: 'light' },
  { section: 'ai', theme: 'dark' },
  { section: 'capture', theme: 'dark' },
  { section: 'shortcuts', theme: 'dark' },
  { section: 'recurring', theme: 'light' },
  { section: 'learned', theme: 'dark' },
  { section: 'memory', theme: 'light' },
  { section: 'privacy', theme: 'light' },
  { section: 'data', theme: 'dark' },
  { section: 'permissions', theme: 'dark' },
  { section: 'about', theme: 'light' }
]

export function Gallery() {
  return (
    <div data-theme="dark" className="h-full overflow-auto bg-[oklch(0.15_0.004_286)] text-ink-1" style={{ userSelect: 'text' }}>
      <div className="mx-auto flex max-w-[1240px] flex-col gap-12 p-8">
        <header>
          <h1 className="text-display font-semibold">AmbientMind gallery</h1>
          <p className="mt-1 text-body text-ink-3">Every component in every state, against the mock bridge. Dev only.</p>
        </header>

        <Section title="Tokens">
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            {['ink-1', 'ink-2', 'ink-3', 'ink-4', 'accent', 'success', 'soon', 'warning', 'danger', 'fill-2', 'hairline-2'].map((c) => (
              <Swatch key={c} name={c} color={c} />
            ))}
          </div>
          <div className="flex items-baseline gap-6">
            <span className="text-display font-semibold">Display 20</span>
            <span className="text-title font-medium">Title 15</span>
            <span className="text-body">Body 13</span>
            <span className="text-small text-ink-2">Small 12</span>
            <span className="text-micro text-ink-3">Micro 11</span>
          </div>
        </Section>

        <Section title="Primitives">
          <Backdrops width={380}>
            <div className="glass flex flex-col gap-3 p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <Button variant="primary">Add</Button>
                <Button>Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Delete</Button>
                <Button disabled>Disabled</Button>
              </div>
              <div className="flex items-center gap-1">
                <IconButton label="Search">
                  <Search />
                </IconButton>
                <IconButton label="Capture">
                  <Plus />
                </IconButton>
                <IconButton label="Ask" active>
                  <MessageCircle />
                </IconButton>
                <IconButton label="Settings">
                  <Settings />
                </IconButton>
                <span className="ml-auto flex gap-1">
                  <Kbd>⌃⌥Space</Kbd>
                  <Kbd>⌘Z</Kbd>
                  <Kbd>Esc</Kbd>
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Check checked={false} onChange={noop} label="Neutral" />
                <Check checked={false} onChange={noop} label="Soon" tone="soon" />
                <Check checked={false} onChange={noop} label="Today" tone="warning" />
                <Check checked={false} onChange={noop} label="Overdue" tone="danger" />
                <Check checked onChange={noop} label="Done" />
              </div>
              <StatusLine text="Checking mail and calendar…" live />
              <StatusLine text="2 due today" />
            </div>
          </Backdrops>
          <State name="Toast">
            <ToastProvider>
              <ToastDemo />
            </ToastProvider>
          </State>
        </Section>

        <Section title="Orb">
          <Backdrops width={760}>
            <div className="flex flex-wrap justify-between gap-y-4">
              {ORB_STATES.map(([name, orbTasks, activity, attention]) => (
                <div key={name} className="flex w-20 flex-col items-center gap-1.5">
                  <Orb look={orbLook({ tasks: orbTasks, now: NOW, activity, attention })} />
                  <span className="text-center text-micro text-ink-1 [text-shadow:0_1px_2px_rgb(0_0_0/0.6)]">{name}</span>
                </div>
              ))}
            </div>
          </Backdrops>
        </Section>

        <Section title="Quick Capture">
          <State name="Empty">
            <Backdrops width={600} only={[0, 1]}>
              <QuickCapture />
            </Backdrops>
          </State>
          <State name="Typing, with what it understood">
            <Backdrops width={600} only={[0, 2]}>
              <QuickCapture initialValue="Call @Priya about the contract tomorrow at 5pm asap" />
            </Backdrops>
          </State>
          <State name="Recurring">
            <Backdrops width={600} only={[0]}>
              <QuickCapture initialValue="Tuition every tue, thu and sat at 5pm" />
            </Backdrops>
          </State>
          <State name="Listening">
            <Backdrops width={600} only={[0]}>
              <QuickCapture initialPhase="listening" />
            </Backdrops>
          </State>
          <State name="Held, with live words">
            <Backdrops width={600} only={[0]}>
              <QuickCapture initialPhase="listening" initialHolding initialPartial="Call Priya about the venue by Friday" />
            </Backdrops>
          </State>
          <State name="Writing it down">
            <Backdrops width={600} only={[0]}>
              <QuickCapture initialPhase="transcribing" />
            </Backdrops>
          </State>
          <State name="Saved">
            <Backdrops width={600} only={[0]}>
              <QuickCapture initialPhase="saved" />
            </Backdrops>
          </State>
          <State name="Microphone blocked">
            <Backdrops width={600} only={[0]}>
              <QuickCapture initialMessage={{ text: 'The microphone is blocked. Allow it in System Settings → Privacy & Security → Microphone.', error: true }} />
            </Backdrops>
          </State>
        </Section>

        <Section title="Notch">
          <State name="Listening">
            <Backdrops width={460} only={[0]}>
              <Notch initial={{ phase: 'listening', heard: '', reply: '', level: 0.35 }} />
            </Backdrops>
          </State>
          <State name="Hearing you">
            <Backdrops width={460} only={[0]}>
              <Notch initial={{ phase: 'listening', heard: 'buy milk tomorrow', reply: '', level: 0.55 }} />
            </Backdrops>
          </State>
          <State name="Reply">
            <Backdrops width={460} only={[1]}>
              <Notch initial={{ phase: 'result', heard: 'buy milk tomorrow', reply: 'Added “Buy milk”', level: 0 }} />
            </Backdrops>
          </State>
        </Section>

        <Section title="Onboarding">
          {ONBOARDING_STEPS.map((step, i) => (
            <State key={step} name={`Onboarding ${step}`}>
              <div className="flex justify-center rounded-xl p-8" style={BACKDROPS[i % 2 === 0 ? 1 : 0]!.style}>
                <MacWindow theme={i % 2 === 0 ? 'light' : 'dark'} width={640} height={560}>
                  <Onboarding initialStep={step} applyTheme={false} />
                </MacWindow>
              </div>
            </State>
          ))}
        </Section>

        <Section title="Settings">
          <State name="Settings sources classroom">
            <div className="flex justify-center rounded-xl p-8" style={BACKDROPS[0]!.style}>
              <MacWindow theme="dark" width={760} height={860}>
                <SettingsApp initialSection="sources" applyTheme={false} />
              </MacWindow>
            </div>
          </State>
          {SETTINGS_STATES.map(({ section, theme }) => (
            <State key={`${section}-${theme}`} name={`Settings ${section} ${theme}`}>
              <div className="flex justify-center rounded-xl p-8" style={BACKDROPS[theme === 'light' ? 1 : 0]!.style}>
                <SettingsWindow section={section} theme={theme} />
              </div>
            </State>
          ))}
        </Section>

        <Section title="Chat">
          <State name="Chat empty">
            <Backdrops width={460} only={[0, 1]}>
              <div className="h-[420px]">
                <Chat initialEntries={[]} />
              </div>
            </Backdrops>
          </State>
          <State name="Chat conversation">
            <Backdrops width={460} only={[0, 2]}>
              <div className="h-[560px]">
                <Chat
                  initialEntries={[
                    { role: 'user', content: "What's urgent today?" },
                    {
                      role: 'assistant',
                      content:
                        'Two things need you today:\n\n- **Reply to Priya** about the vendor contract. It was due 5 hours ago.\n- **Prepare slides** for the design review at 3 pm.\n\nEverything else can wait until tomorrow.'
                    },
                    { role: 'user', content: 'Push the slides to tomorrow morning and remind me about the passport on Friday' },
                    {
                      role: 'assistant',
                      content: 'Done. The slides are now due tomorrow at 9 am, and the passport renewal is due Friday.',
                      actions: ['Moved “Prepare slides for the design review” to tomorrow 09:00', 'Added “Renew passport”, due Friday 17:00']
                    }
                  ]}
                />
              </div>
            </Backdrops>
          </State>
          <State name="Chat thinking">
            <Backdrops width={460} only={[0]}>
              <div className="h-[260px]">
                <Chat initialEntries={[{ role: 'user', content: 'Clear everything that came from Gmail this week' }]} initialBusy />
              </div>
            </Backdrops>
          </State>
          <State name="Chat stopped and failed">
            <Backdrops width={460} only={[0]}>
              <div className="h-[320px]">
                <Chat
                  initialEntries={[
                    { role: 'user', content: 'Summarise my week' },
                    { role: 'assistant', content: '', stopped: true },
                    { role: 'user', content: 'What is due tomorrow?' },
                    { role: 'assistant', content: '', failed: 'Could not reach the model at 127.0.0.1:11435. If the model is not running, start it and try again.' }
                  ]}
                />
              </div>
            </Backdrops>
          </State>
        </Section>

        <Section title="Notice, Help, Do">
          <State name="Daily briefing">
            <Backdrops only={[0, 1]}>
              <div className="glass p-1.5">
                <BriefingCard briefing={buildBriefing(tasks, NOW)} />
              </div>
            </Backdrops>
          </State>
          <State name="Why wasn’t this added">
            <Backdrops only={[0]}>
              <div className="glass p-1.5">
                <SkipList skips={sampleSkips} />
              </div>
            </Backdrops>
          </State>
          <State name="Authority gate">
            <Backdrops only={[0, 1]}>
              <PanelState tasks={suggested} />
            </Backdrops>
          </State>
          <State name="Dry-run before a write">
            <Backdrops only={[0, 1]}>
              <div className="glass p-1.5">
                <DryRunCard actions={sampleActions} onApprove={noop} onReject={noop} />
              </div>
            </Backdrops>
          </State>
          <State name="Work session">
            <Backdrops only={[0]} width={380}>
              <div className="glass max-h-[520px] overflow-auto p-1.5">
                <SessionPanel state={sampleSession} {...sessionNoop} />
              </div>
            </Backdrops>
          </State>
          <State name="Guide pointer never clicks">
            <Backdrops only={[0, 2]} width={420}>
              <div className="relative h-[180px] overflow-hidden rounded-xl bg-fill-2">
                <p className="absolute top-8 left-10 rounded-control bg-fill px-3 py-1.5 text-body text-ink-1 hairline">Submit</p>
                <PointerOverlay target={{ label: 'Submit', frame: { x: 40, y: 28, width: 88, height: 32 } }} />
              </div>
            </Backdrops>
          </State>
          <State name="Guide drawings stay until cleared">
            <Backdrops only={[0]} width={420}>
              <div className="relative h-[180px] overflow-hidden rounded-xl bg-fill-2">
                <p className="absolute top-16 left-8 rounded-control bg-fill px-3 py-1.5 text-body text-ink-1 hairline">Export</p>
                <p className="absolute top-16 left-52 rounded-control bg-fill px-3 py-1.5 text-body text-ink-1 hairline">Save</p>
                <PointerOverlay
                  targets={[
                    { label: 'Export', frame: { x: 32, y: 64, width: 88, height: 32 }, shape: 'circle' },
                    { label: 'Save', frame: { x: 208, y: 64, width: 72, height: 32 }, shape: 'box' }
                  ]}
                />
              </div>
            </Backdrops>
          </State>
        </Section>

        <Section title="Panel">
          <State name="Live (interactive: Space completes, s snoozes, ⌘Z undoes, Enter opens details)">
            <Backdrops only={[0]}>
              <LivePanel />
            </Backdrops>
          </State>
          <State name="A sample day">
            <Backdrops>
              <PanelState />
            </Backdrops>
          </State>
          <State name="Syncing, with a suggestion and a pattern">
            <Backdrops only={[0, 1]}>
              <PanelState tasks={[...tasks.slice(0, 2), ...suggested]} activity="syncing" recurrence={[sampleSuggestion()]} />
            </Backdrops>
          </State>
          <State name="All clear">
            <Backdrops>
              <PanelState tasks={[]} />
            </Backdrops>
          </State>
          <State name="Something needs fixing">
            <Backdrops only={[0, 1]}>
              <PanelState tasks={tasks.slice(2, 4)} health={unhealthy} />
            </Backdrops>
          </State>
          <State name="Google can be connected">
            <Backdrops only={[0]}>
              <PanelState tasks={[]} health={googleDisconnectedReport()} />
            </Backdrops>
          </State>
          <State name="Long titles and more than the visible limit">
            <Backdrops only={[0]}>
              <PanelState tasks={longTasks} maxVisible={5} />
            </Backdrops>
          </State>
        </Section>
      </div>
    </div>
  )
}
