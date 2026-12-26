import { useEffect, useState } from 'react'
import { describeAppleReason } from '@shared/aiStatus'
import { AUTO_ADD_CHOICES, AUTO_ADD_THRESHOLD, EXTRACT_MIN_CONFIDENCE, formatConfidence } from '@shared/autoAdd'
import { REMIND_CHOICES, type RemindBefore } from '@shared/dueAlerts'
import type { Course } from '@shared/fileIndex'
import { SKIP_REASON_LABEL, type SkipEntry } from '@shared/skipLog'
import type { PermissionKind, PermissionState } from '@shared/permissions'
import {
  ABOUT_ME_MAX_CHARS,
  WHISPER_MODELS,
  type AiEngine,
  type AiEnginePreference,
  type AppleSourcesStatus,
  type Config,
  type HealthReport,
  type OverlayCorner,
  type SpeechEngineInfo,
  type SyncSummary,
  type ThemeChoice
} from '@shared/types'
import { Button } from '@/ui/Button'
import { cn } from '@/ui/cn'
import { SETTINGS_APP, THIS_DEVICE } from '@/ui/device'
import { Orb } from '@/ui/Orb'
import { DraftInput, DraftTextarea } from './DraftField'
import { areaClass, fieldClass, Group, Page, Pill, Row, Segmented, Select, Toggle } from './controls'

export interface AccountStatus {
  google: boolean
  googleEmail: string | null
  credentialsConfigured: boolean
  classroom: boolean
}

export interface SettingsData {
  config: Config
  account: AccountStatus
  ragCount: number
  health: HealthReport | null
  sync: SyncSummary | null
  learned: { title: string; deletes: number }[]
  memory: { role: 'student' | 'teacher' | 'both' | null; facts: { id: string; text: string; source: string }[] }
  permissions: PermissionState[]
  appInfo: { version: string; userData: string } | null
  speech: SpeechEngineInfo
  apple: AppleSourcesStatus
  skips: SkipEntry[]
  courses: Course[]
}

export interface SettingsActions {
  patch: (partial: Partial<Config>) => Promise<void>
  refresh: () => Promise<void>
  /** Runs a slow action with the buttons disabled; a returned string is shown as a toast. */
  run: (label: string, task: () => Promise<string | void>) => Promise<void>
  busy: string | null
  setLearned: (learned: SettingsData['learned']) => void
  setMemory: (memory: SettingsData['memory']) => void
  setApple: (apple: AppleSourcesStatus) => void
  setSkips: (skips: SkipEntry[]) => void
  setCourses: (courses: Course[]) => void
}

interface PageProps {
  data: SettingsData
  actions: SettingsActions
}

export function relativeTime(iso: string | null, now = Date.now()): string {
  if (!iso) return 'Never'
  const ms = now - Date.parse(iso)
  if (!Number.isFinite(ms)) return 'Never'
  const minutes = Math.round(ms / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  return `${Math.round(hours / 24)} d ago`
}

const CORNERS: { value: OverlayCorner; label: string }[] = [
  { value: 'top-right', label: 'Top right' },
  { value: 'top-left', label: 'Top left' },
  { value: 'bottom-right', label: 'Bottom right' },
  { value: 'bottom-left', label: 'Bottom left' }
]

const ENGINES: { value: AiEnginePreference; label: string }[] = [
  { value: 'auto', label: 'Automatic' },
  { value: 'apple', label: 'Apple' },
  { value: 'ollama', label: 'Ollama' }
]


function engineName(engine: AiEngine | null, ollamaModel: string): string {
  if (engine === 'apple') return 'Apple Intelligence'
  if (engine === 'ollama') return `Ollama · ${ollamaModel}`
  return 'Nothing available'
}

function modelRoleLabel(role: HealthReport['models'][number]['role']): string {
  if (role === 'extraction') return 'Task model'
  if (role === 'chat') return 'Help & chat model'
  return 'Memory model'
}

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' }
]

const VISIBLE = [3, 5, 7, 10, 12, 15, 20]
const INTERVALS: Config['syncIntervalMinutes'][] = [5, 15, 30, 60]

export function General({ data: { config }, actions: { patch } }: PageProps) {
  const visible = VISIBLE.includes(config.maxTasksVisible) ? VISIBLE : [...VISIBLE, config.maxTasksVisible].sort((a, b) => a - b)
  return (
    <Page title="General">
      <Group>
        <Row label="Appearance" description="For Settings. The orb and its panel stay dark.">
          <Segmented label="Appearance" value={config.theme} options={THEMES} onChange={(theme) => void patch({ theme })} />
        </Row>
        <Row
          label="Orb position"
          description={
            config.overlayAnchorX != null
              ? 'Drag the orb to move it. A corner snap forgets that spot.'
              : 'Drag the orb anywhere, or snap it to a corner.'
          }
        >
          <Select
            aria-label="Orb position"
            value={config.overlayCorner}
            onChange={(e) =>
              void patch({
                overlayCorner: e.target.value as OverlayCorner,
                overlayAnchorX: null,
                overlayAnchorY: null
              })
            }
          >
            {CORNERS.map((corner) => (
              <option key={corner.value} value={corner.value}>
                {corner.label}
              </option>
            ))}
          </Select>
        </Row>
        <Row label="Tasks before “Show more”">
          <Select aria-label="Tasks before Show more" value={config.maxTasksVisible} onChange={(e) => void patch({ maxTasksVisible: Number(e.target.value) })}>
            {visible.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </Row>
        <Row label="Remind me" description="A notification before a task is due, with Done and Snooze 1 hour.">
          <Select
            aria-label="Remind me"
            value={config.remindBeforeMinutes === null ? 'off' : String(config.remindBeforeMinutes)}
            onChange={(e) => void patch({ remindBeforeMinutes: e.target.value === 'off' ? null : (Number(e.target.value) as RemindBefore) })}
          >
            {REMIND_CHOICES.map((choice) => (
              <option key={choice.label} value={choice.minutes === null ? 'off' : choice.minutes}>
                {choice.label}
              </option>
            ))}
          </Select>
        </Row>
        <Row label="Open at login" description="Adds AmbientMind to your login items. Off until you turn it on.">
          <Toggle label="Open at login" checked={config.launchAtLogin} onChange={(launchAtLogin) => void patch({ launchAtLogin })} />
        </Row>
      </Group>

      <Group
        title="About you"
        footer={`Background for the model when it reads your mail and screen. Never turned into a task, never leaves ${THIS_DEVICE}. ${config.aboutMe.length}/${ABOUT_ME_MAX_CHARS}`}
      >
        <Row label="Your name" description="How your mail addresses you." htmlFor="display-name">
          <DraftInput
            id="display-name"
            value={config.displayName}
            placeholder="Suraj"
            onCommit={(displayName) => patch({ displayName })}
            className={cn(fieldClass, 'w-48')}
          />
        </Row>
        <Row label="Context" htmlFor="about-me" stacked>
          <DraftTextarea
            id="about-me"
            rows={4}
            value={config.aboutMe}
            maxLength={ABOUT_ME_MAX_CHARS}
            placeholder={'College until 4pm on weekdays.\nTuition is non-negotiable.\nI handle the fees, not my brother.'}
            onCommit={(aboutMe) => patch({ aboutMe })}
            className={areaClass}
          />
        </Row>
      </Group>
    </Page>
  )
}

const ipcMessage = (err: unknown) => ((err as Error)?.message ?? '').replace(/^Error invoking remote method '[^']+': (\w*Error: )?/, '')

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}

/** One Apple source: a switch that asks macOS first, and what it last did. */
function AppleSourceRow({
  source,
  apple,
  label,
  idle,
  active,
  onChange
}: {
  source: 'calendar' | 'reminders'
  apple: AppleSourcesStatus
  label: string
  idle: string
  active: string
  onChange: (next: AppleSourcesStatus) => void
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const state = apple[source]
  const problem = error ?? (state.enabled ? state.lastError : null)
  const description = !apple.available
    ? 'Needs the AmbientMind helper, which isn’t running.'
    : problem
      ? <span className="text-danger">{problem}</span>
      : state.enabled
        ? `${active} · checked ${relativeTime(state.lastRun).toLowerCase()}`
        : idle
  return (
    <Row label={label} description={description}>
      <Toggle
        label={label}
        checked={state.enabled}
        onChange={async (on) => {
          if (pending || !apple.available) return
          setPending(true)
          setError(null)
          try {
            onChange(await window.ambient.appleSources.set(source, on))
          } catch (err) {
            setError(ipcMessage(err))
          } finally {
            setPending(false)
          }
        }}
      />
    </Row>
  )
}

export function Sources({ data, actions }: PageProps) {
  const { config, account, sync, apple, permissions } = data
  const { patch, run, busy, refresh, setApple } = actions
  // Accessibility is a Mac-only permission, so its row says which platform this is.
  const onMac = permissions.some((p) => p.kind === 'accessibility')
  return (
    <Page title="Sources" description={`Where tasks come from. Mail is read from ${THIS_DEVICE}; nothing passes through a server of ours.`}>
      <Group
        title="Google"
        footer={
          !account.credentialsConfigured ? (
            <span>
              Google needs an OAuth client file first. Put <code className="font-mono text-ink-2">google-credentials.json</code> in the
              app data folder (see docs/google-setup.md), then connect.{' '}
              <button type="button" className="focus-ring rounded text-accent hover:underline" onClick={() => void window.ambient.openUserData()}>
                Open the folder
              </button>
            </span>
          ) : sync?.lastError ? (
            <span className="text-danger">{sync.lastError}</span>
          ) : undefined
        }
      >
        <Row label="Gmail" description={account.google ? `Connected as ${account.googleEmail ?? 'your account'}` : 'Reads new mail for things you need to do.'}>
          {account.google ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                disabled={!!busy}
                onClick={() =>
                  void run('Disconnecting…', async () => {
                    await window.ambient.accounts.disconnect()
                    await refresh()
                    return 'Google disconnected'
                  })
                }
              >
                Disconnect
              </Button>
              <Button
                size="sm"
                disabled={!!busy}
                onClick={() =>
                  void run('Checking mail…', async () => {
                    const report = await window.ambient.syncNow()
                    await refresh()
                    return report.errors?.length ? report.errors[0] : `Checked ${report.scanned} messages, added ${report.added}`
                  })
                }
              >
                Check now
              </Button>
            </>
          ) : (
            <Button
              variant="primary"
              size="sm"
              disabled={!!busy || !account.credentialsConfigured}
              onClick={() =>
                void run('Waiting for Google…', async () => {
                  await window.ambient.accounts.connect()
                  await refresh()
                  return 'Google connected. The first check can take a minute.'
                })
              }
            >
              Connect
            </Button>
          )}
        </Row>
        {account.google && (
          <Row
            label="Check every"
            description={`Last checked ${relativeTime(sync?.lastRun ?? null).toLowerCase()}${
              sync?.lastReport ? ` · ${sync.lastReport.scanned} read, ${sync.lastReport.added} added` : ''
            }`}
          >
            <Select
              aria-label="Check every"
              value={config.syncIntervalMinutes}
              onChange={(e) => void patch({ syncIntervalMinutes: Number(e.target.value) as Config['syncIntervalMinutes'] })}
            >
              {INTERVALS.map((n) => (
                <option key={n} value={n}>
                  {n === 60 ? '1 hour' : `${n} minutes`}
                </option>
              ))}
            </Select>
          </Row>
        )}
        <Row
          label="Recurring rules on Google Calendar"
          description="Writes only to a separate “AmbientMind” calendar it creates, never yours. You may be asked to reconnect once."
        >
          <Toggle label="Recurring rules on Google Calendar" checked={config.calendarWriteBack} onChange={(calendarWriteBack) => void patch({ calendarWriteBack })} />
        </Row>
        {account.google && (
          <Row
            label="Google Classroom"
            description={
              account.classroom
                ? 'Assignments with a due date become tasks. Announcements still wait in Suggested.'
                : 'Reconnect and tick Classroom on Google’s page. Testing tokens expire after 7 days. If your college blocks the app, Classroom notification emails are parsed instead — still no Drive access.'
            }
          >
            <Pill tone={account.classroom ? 'ok' : 'warn'}>{account.classroom ? 'Connected' : 'Using Gmail fallback'}</Pill>
          </Row>
        )}
      </Group>

      <CourseFolders data={data} actions={actions} />

      {onMac && (
        <Group
          title="On this Mac"
          footer="Read through macOS with your permission; nothing leaves this Mac. Reminders only ever touches its own “AmbientMind” list."
        >
          <AppleSourceRows apple={apple} onChange={setApple} />
        </Group>
      )}
    </Page>
  )
}

function CourseFolders({ data: { courses }, actions: { run, busy, setCourses } }: PageProps) {
  return (
    <Group
      title="Course folders"
      footer="Notes, PDFs and slides in a linked folder are indexed on this Mac. Nothing outside those folders is read."
    >
      {courses.map((course) => (
        <Row key={course.id} label={course.title} description={course.folder}>
          <Button
            size="sm"
            variant="ghost"
            disabled={!!busy}
            onClick={() =>
              void run('Indexing…', async () => {
                const report = await window.ambient.courses.reindex(course.id)
                return report.errors[0] ?? `Indexed ${report.files} files, ${report.chunks} passages`
              })
            }
          >
            Reindex
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!!busy}
            onClick={() =>
              void run('Removing…', async () => {
                setCourses(await window.ambient.courses.remove(course.id))
                return `Removed ${course.title}`
              })
            }
          >
            Remove
          </Button>
        </Row>
      ))}
      <Row label="Link a course folder" description="Markdown, text, code, PDF, Word and PowerPoint. Reindexes when a file changes.">
        <Button
          size="sm"
          variant="primary"
          disabled={!!busy}
          onClick={() =>
            void run('Waiting for a folder…', async () => {
              setCourses(await window.ambient.courses.add(''))
              return 'Folder linked. Indexing in the background.'
            })
          }
        >
          Choose folder
        </Button>
      </Row>
    </Group>
  )
}

function SkippedMail({ data: { skips } }: Pick<PageProps, 'data'>) {
  if (skips.length === 0) return null
  return (
    <Group title="Why wasn’t this added?" footer="Reasons already known at sync time. The model is not asked again.">
      {skips.slice(0, 20).map((entry) => (
        <Row key={entry.id} label={entry.subject.trim() || '(no subject)'} description={`${SKIP_REASON_LABEL[entry.reason]}${entry.detail ? ` · ${entry.detail}` : ''}`} />
      ))}
    </Group>
  )
}

export function AppleSourceRows({ apple, onChange }: { apple: AppleSourcesStatus; onChange: (next: AppleSourcesStatus) => void }) {
  return (
    <>
      <AppleSourceRow
        source="calendar"
        apple={apple}
        label="Apple Calendar"
        idle="Meetings with other people in the next two days become prep tasks. Covers every account in Internet Accounts."
        active={`${plural(apple.calendar.upcoming, 'meeting')} to prepare for`}
        onChange={onChange}
      />
      <AppleSourceRow
        source="reminders"
        apple={apple}
        label="Reminders"
        idle="Two-way with an “AmbientMind” list: finish a task on your iPhone and it clears here."
        active={`${plural(apple.reminders.linked, 'task')} in ${apple.reminders.list ?? 'the AmbientMind list'}`}
        onChange={onChange}
      />
    </>
  )
}

export function AiModels({ data, actions }: PageProps) {
  const { config, health, ragCount, account } = data
  const { patch, run, busy, refresh } = actions
  return (
    <Page title="AI & Models" description={`Everything runs on ${THIS_DEVICE}. No prompt or email is sent anywhere.`}>
      <Group
        title="Status"
        footer={
          health && health.problems.length > 0 ? (
            <ul className="flex flex-col gap-1 text-warning">
              {health.problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          ) : undefined
        }
      >
        {health?.ai.apple && (
          <Row
            label="Apple Intelligence"
            description={health.ai.apple.available ? 'On this Mac, private and fast.' : describeAppleReason(health.ai.apple.reason)}
          >
            <Pill tone={health.ai.apple.available ? 'ok' : 'warn'}>{health.ai.apple.available ? 'Ready' : 'Off'}</Pill>
          </Row>
        )}
        <Row label="Ollama" description={health?.ollama.url ?? 'Checking…'}>
          {health && <Pill tone={health.ollama.running ? 'ok' : 'bad'}>{health.ollama.running ? 'Running' : 'Not reachable'}</Pill>}
          <Button variant="ghost" size="sm" onClick={() => void run('Checking…', refresh)}>
            Check again
          </Button>
        </Row>
        {health?.models.map((model) => (
          <Row
            key={`${model.role}:${model.name}`}
            label={modelRoleLabel(model.role)}
            description={<span className="font-mono text-micro">{model.name}</span>}
          >
            <Pill tone={model.present ? 'ok' : 'warn'}>{model.present ? 'Ready' : 'Not downloaded'}</Pill>
          </Row>
        ))}
        {health && (
          <Row label="Answering now" description="What reads your mail at the moment.">
            <Pill tone={health.ai.engine ? 'ok' : 'bad'}>{engineName(health.ai.engine, config.ollamaModel)}</Pill>
          </Row>
        )}
      </Group>

      {health?.ai.apple && (
        <Group title="Engine" footer="Automatic reads mail with Apple Intelligence when it’s ready, and uses Ollama for chat, for mail too long for Apple’s model, and whenever Apple isn’t available.">
          <Row label="Use">
            <Segmented label="AI engine" value={config.aiEngine} options={ENGINES} onChange={(aiEngine) => void patch({ aiEngine })} />
          </Row>
        </Group>
      )}

      <Group
        title="Model"
        footer="Help & chat uses Extract when blank. On this 24 GB Mac you can set Help to qwen3:8b (already pulled)."
      >
        <Row label="Extract model" htmlFor="ollama-model">
          <DraftInput
            id="ollama-model"
            value={config.ollamaModel}
            onCommit={(ollamaModel) => patch({ ollamaModel })}
            className={cn(fieldClass, 'w-56 font-mono text-small')}
          />
        </Row>
        <Row label="Help & chat model" htmlFor="ollama-chat-model">
          <DraftInput
            id="ollama-chat-model"
            value={config.ollamaChatModel}
            placeholder={config.ollamaModel}
            onCommit={(ollamaChatModel) => patch({ ollamaChatModel })}
            className={cn(fieldClass, 'w-56 font-mono text-small')}
          />
        </Row>
      </Group>

      <Group
        title="Suggestions"
        footer={`Extraction drops anything below ${formatConfidence(EXTRACT_MIN_CONFIDENCE)}. Auto-add is off until you turn it on, and never runs for unverified or blocked senders. The default on-threshold is ${formatConfidence(AUTO_ADD_THRESHOLD)}.`}
      >
        <Row label="Add confident tasks straight away" description="Trusted sender, quote found in the message, and a score at or above the threshold.">
          <Toggle
            label="Add confident tasks straight away"
            checked={config.autoAcceptAbove !== null}
            onChange={(on) => void patch({ autoAcceptAbove: on ? AUTO_ADD_THRESHOLD : null })}
          />
        </Row>
        {config.autoAcceptAbove != null && (
          <Row label="Auto-add at or above" description={`Must be at least ${formatConfidence(EXTRACT_MIN_CONFIDENCE)}, the extraction floor.`}>
            <Segmented
              label="Auto-add threshold"
              value={String(config.autoAcceptAbove)}
              options={AUTO_ADD_CHOICES.map((value) => ({ value: String(value), label: formatConfidence(value) }))}
              onChange={(next) => void patch({ autoAcceptAbove: Number(next) })}
            />
          </Row>
        )}
      </Group>

      <SkippedMail data={data} />

      <Group title="Learning">
        <Row label="Examples remembered" description="Similar past mail is shown to the model, so it learns how you work.">
          <span className="tabular text-body text-ink-2">{ragCount}</span>
        </Row>
        <Row label="Measure accuracy on your mail" description={`Exports recent mail with today’s answers filled in, for you to correct. Stays on ${THIS_DEVICE}.`}>
          <Button
            size="sm"
            disabled={!!busy || !account.google}
            onClick={() =>
              void run('Reading your mail… this takes a few minutes.', async () => {
                const result = await window.ambient.exportCorpus()
                return `Wrote ${result.messages} messages to ${result.path}`
              })
            }
          >
            Export
          </Button>
        </Row>
      </Group>
    </Page>
  )
}

export const PERMISSION_NAMES: Record<PermissionKind, string> = {
  microphone: 'Microphone',
  screen: 'Screen Recording',
  accessibility: 'Accessibility'
}

export const PERMISSION_USE: Record<PermissionKind, string> = {
  microphone: `To talk to Quick Capture. Audio is transcribed on ${THIS_DEVICE} and never saved.`,
  screen: 'Only when you ask it to read your screen. Nothing is recorded or kept.',
  accessibility: 'Reads the text of the window in front when you capture it, with no screenshot. Password managers are never read.'
}

export function permissionPill(permission: PermissionState) {
  switch (permission.status) {
    case 'granted':
      return <Pill tone="ok">Allowed</Pill>
    case 'denied':
      return <Pill tone="warn">Off</Pill>
    case 'restricted':
      return <Pill tone="bad">Blocked</Pill>
    case 'not-determined':
      // macOS never asks for Accessibility on its own; it is simply off until allowed.
      return <Pill tone="quiet">{permission.kind === 'accessibility' ? 'Off' : 'Asks on first use'}</Pill>
    default:
      return <Pill tone="quiet">Not needed</Pill>
  }
}

/**
 * Allow where macOS still shows a prompt; System Settings once it has been
 * refused, since macOS never asks twice.
 */
export function PermissionAction({ permission, onChange }: { permission: PermissionState; onChange: () => void }) {
  if (permission.status === 'granted' || !permission.canOpenSettings) return null
  if (permission.status === 'not-determined' && permission.kind !== 'screen') {
    return (
      <Button
        size="sm"
        onClick={async () => {
          await window.ambient.requestPermission(permission.kind)
          onChange()
        }}
      >
        Allow
      </Button>
    )
  }
  return (
    <Button size="sm" onClick={() => void window.ambient.openPermissionSettings(permission.kind)}>
      Open {SETTINGS_APP}
    </Button>
  )
}

function PermissionRow({ permission, onChange }: { permission: PermissionState; onChange: () => void }) {
  return (
    <Row label={PERMISSION_NAMES[permission.kind]} description={permission.help ?? PERMISSION_USE[permission.kind]}>
      {permissionPill(permission)}
      <PermissionAction permission={permission} onChange={onChange} />
    </Row>
  )
}

/**
 * Apple's speech model, on a Mac that supports it. macOS keeps it with
 * Dictation's models, outside the app, so it is only fetched on request.
 */
function LiveWordsRow({ speech, onChange }: { speech: SpeechEngineInfo; onChange: () => void }) {
  const [progress, setProgress] = useState<number | null>(speech.installing)
  const [error, setError] = useState<string | null>(null)
  const apple = speech.apple
  const downloading = progress !== null

  useEffect(() => {
    if (!downloading) return
    const timer = setInterval(() => {
      void window.ambient.speech.engine().then((info) => {
        if (info.installing !== null) setProgress(info.installing)
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [downloading])

  if (!apple?.available) return null
  if (apple.installed) {
    return (
      <Row label="Live words" description={error ?? `Words appear as you talk and land the moment you stop. Runs on ${THIS_DEVICE}.`}>
        <Pill tone="ok">On</Pill>
      </Row>
    )
  }
  return (
    <Row
      label="Live words"
      description={
        error ??
        (downloading || apple.downloading
          ? 'macOS is downloading the speech model. You can keep working.'
          : 'Words appear as you talk. A one-time download, kept by macOS with Dictation.')
      }
    >
      {downloading || apple.downloading ? (
        <Pill tone="quiet">{progress ? `Downloading ${Math.round(progress * 100)}%` : 'Downloading…'}</Pill>
      ) : (
        <Button
          size="sm"
          onClick={async () => {
            setError(null)
            setProgress(0)
            try {
              await window.ambient.speech.install()
            } catch {
              setError('The download didn’t finish. Check your connection and try again.')
            } finally {
              setProgress(null)
              onChange()
            }
          }}
        >
          Download
        </Button>
      )}
    </Row>
  )
}

export function Capture({ data: { config, permissions, speech }, actions: { patch, refresh } }: PageProps) {
  const screen = permissions.find((p) => p.kind === 'screen')
  const accessibility = permissions.find((p) => p.kind === 'accessibility')
  const live = speech.engine === 'apple'
  return (
    <Page title="Capture" description="Add tasks by typing, talking or pointing at your screen.">
      <Group
        title="Voice"
        footer={
          live
            ? 'Hold the Quick Capture shortcut to talk and let go to finish, or tap it twice. “Help me with X”, “where is that button?” and “mark done” go through the same hold. The voice model below is only used if live words are unavailable.'
            : 'Speech is turned into text on the CPU, so a larger model costs seconds, not memory. A new model downloads once, in the background. “Help me with X” and “mark done” work from the same box as a typed task.'
        }
      >
        <LiveWordsRow speech={speech} onChange={() => void refresh()} />
        <Row
          label="Speak replies"
          description="Off until you turn it on. Uses this Mac’s voices, never a cloud one."
        >
          <Toggle label="Speak replies" checked={config.speakReplies} onChange={(on) => void patch({ speakReplies: on })} />
        </Row>
        <Row
          label="Wake word"
          description="Off until you turn it on. Say “Ambi” and a notch drops down with your words and the reply. The mic stays open while this is on; audio stays on this computer."
        >
          <Toggle label="Wake word" checked={config.wakeWord} onChange={(on) => void patch({ wakeWord: on })} />
        </Row>
        <Row
          label="Desktop mode"
          description="Short lines such as “scroll down” or “open Safari” run with no model. Dry-run only describes the command. Background acts without moving the pointer. Drive may move the pointer. Guide points and never clicks."
        >
          <Select
            aria-label="Desktop mode"
            value={config.companionMode}
            onChange={(e) => void patch({ companionMode: e.target.value as typeof config.companionMode })}
          >
            <option value="dry-run">Dry-run</option>
            <option value="background">Background</option>
            <option value="drive">Drive</option>
            <option value="guide">Guide</option>
          </Select>
        </Row>
        <Row label={live ? 'Fallback voice model' : 'Voice model'}>
          <Select aria-label="Voice model" value={config.whisperModel} onChange={(e) => void patch({ whisperModel: e.target.value })}>
            {WHISPER_MODELS.map((model) => (
              <option key={model.id} value={model.id}>
                {model.label}
              </option>
            ))}
          </Select>
        </Row>
      </Group>
      {screen && (
        <Group
          title="Screen"
          footer={
            accessibility
              ? 'Say “add what’s on my screen” in Quick Capture, or use the capture shortcut. Ask “where is that button?” or “what does this error mean?” to point at a control or explain the window — it never clicks. With Accessibility it reads the window’s text directly; Screen Recording covers apps that don’t expose any.'
              : 'Say “add what’s on my screen” in Quick Capture, or use the capture shortcut. Ask “where is that button?” to point at a control — it never clicks.'
          }
        >
          <Row label="Read the screen" description="Off until you turn it on. While it reads, the orb says so.">
            <Toggle label="Read the screen" checked={config.screenReading} onChange={(on) => void patch({ screenReading: on })} />
          </Row>
          {config.screenReading && accessibility && <PermissionRow permission={accessibility} onChange={() => void refresh()} />}
          {config.screenReading && <PermissionRow permission={screen} onChange={() => void refresh()} />}
          {config.screenReading && (
            <Row
              label="Never read"
              htmlFor="excluded-apps"
              description="One app per line, by name or bundle id. Password managers are never read."
              stacked
            >
              <DraftTextarea
                id="excluded-apps"
                rows={3}
                value={config.excludedApps.join('\n')}
                placeholder={'Messages\ncom.tinyspeck.slackmacgap'}
                onCommit={(text) => patch({ excludedApps: text.split('\n') })}
                className={areaClass}
              />
            </Row>
          )}
        </Group>
      )}
    </Page>
  )
}

export function Learned({ data: { learned }, actions: { setLearned } }: PageProps) {
  return (
    <Page title="Learned" description="Things you deleted again and again without doing. New ones are kept off your list.">
      {learned.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-inner bg-fill px-6 py-10 text-center hairline">
          <p className="text-body text-ink-2">Nothing learned yet</p>
          <p className="max-w-[300px] text-small text-ink-3">When you keep deleting the same kind of task, it shows up here so you can undo it.</p>
        </div>
      ) : (
        <Group>
          {learned.map((entry) => (
            <Row key={entry.title} label={entry.title} description={`Deleted ${entry.deletes} times`}>
              <Button variant="ghost" size="sm" onClick={async () => setLearned(await window.ambient.learned.forget(entry.title))}>
                Allow again
              </Button>
            </Row>
          ))}
        </Group>
      )}
    </Page>
  )
}

export function Memory({ data: { memory }, actions: { setMemory } }: PageProps) {
  return (
    <Page title="Memory" description="Who you are and what you asked me to remember. Stored only on this computer.">
      <Group>
        <Row label="Role" description="Student and teacher packs use this.">
          <Select
            aria-label="Role"
            value={memory.role ?? ''}
            onChange={(e) => {
              const value = e.target.value
              const role = value === 'student' || value === 'teacher' || value === 'both' ? value : null
              void window.ambient.memory.setRole(role).then(setMemory)
            }}
          >
            <option value="">Not set</option>
            <option value="student">Student</option>
            <option value="teacher">Teacher</option>
            <option value="both">Both</option>
          </Select>
        </Row>
      </Group>
      {memory.facts.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-inner bg-fill px-6 py-10 text-center hairline">
          <p className="text-body text-ink-2">Nothing remembered yet</p>
          <p className="max-w-[320px] text-small text-ink-3">Say “remember I teach CS50 on Tuesdays” and it shows up here so you can forget it.</p>
        </div>
      ) : (
        <Group>
          {memory.facts.map((fact) => (
            <Row key={fact.id} label={fact.text} description={fact.source === 'user' ? 'You asked me to remember this' : fact.source}>
              <Button variant="ghost" size="sm" onClick={async () => setMemory(await window.ambient.memory.forget(fact.id))}>
                Forget
              </Button>
            </Row>
          ))}
        </Group>
      )}
    </Page>
  )
}

export function Permissions({ data: { permissions }, actions: { refresh } }: PageProps) {
  return (
    <Page
      title="Permissions"
      description={`Asked for only when a feature needs it. Changes in ${SETTINGS_APP} show up here when you come back.`}
    >
      <Group>
        {permissions.map((permission) => (
          <PermissionRow key={permission.kind} permission={permission} onChange={() => void refresh()} />
        ))}
      </Group>
    </Page>
  )
}

export function About({ data: { appInfo } }: PageProps) {
  return (
    <Page title="About">
      <div className="flex items-center gap-4 rounded-inner bg-fill px-4 py-4 hairline">
        <span data-theme="dark" className="contents">
          <Orb look={{ motion: 'breathing', calm: true, arc: null, badge: null, attention: false, peek: '' }} size={48} />
        </span>
        <div>
          <p className="text-title font-semibold text-ink-1">AmbientMind</p>
          <p className="text-small text-ink-3">Version {appInfo?.version ?? '…'} · Your tasks, noticed for you.</p>
        </div>
      </div>
      <Group>
        <Row label="Welcome tour" description="The first-run guide: sources, permissions, model and shortcuts.">
          <Button size="sm" onClick={() => window.ambient.openOnboarding()}>
            Show again
          </Button>
        </Row>
        <Row label="Data folder" description={<span className="font-mono text-micro break-all">{appInfo?.userData ?? '…'}</span>}>
          <Button size="sm" onClick={() => void window.ambient.openUserData()}>
            Show
          </Button>
        </Row>
      </Group>
      <Group footer="Free and open source under the MIT licence, by Suraj Singh Shekhawat.">
        <Row label="Privacy policy" description="What AmbientMind reads, what it keeps and for how long, and what leaves this computer.">
          <Button size="sm" onClick={() => void window.ambient.openLegal('privacy')}>
            Open
          </Button>
        </Row>
        <Row label="Terms of use">
          <Button size="sm" onClick={() => void window.ambient.openLegal('terms')}>
            Open
          </Button>
        </Row>
        <Row label="Open-source licences" description="The software AmbientMind is built on, and its licences.">
          <Button size="sm" onClick={() => void window.ambient.openLegal('notices')}>
            Open
          </Button>
        </Row>
      </Group>
    </Page>
  )
}
