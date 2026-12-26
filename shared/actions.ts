export type RiskTier = 'auto' | 'ask' | 'never'
export type ActionStatus = 'proposed' | 'approved' | 'done' | 'undone' | 'refused'

export const ACTION_KINDS = [
  'task_add',
  'task_update',
  'task_done',
  'task_reopen',
  'task_delete',
  'task_snooze',
  'task_repeat',
  'open_path',
  'open_url',
  'calendar_block',
  'create_file',
  'compose_email',
  'ui_press',
  'ui_type',
  'ui_scroll',
  'open_app'
] as const

export type ActionKind = (typeof ACTION_KINDS)[number]

export const KIND_RISK: Record<ActionKind, RiskTier> = {
  task_add: 'auto',
  task_update: 'auto',
  task_done: 'auto',
  task_reopen: 'auto',
  task_delete: 'auto',
  task_snooze: 'auto',
  task_repeat: 'auto',
  open_path: 'ask',
  open_url: 'ask',
  calendar_block: 'ask',
  create_file: 'ask',
  compose_email: 'ask',
  ui_press: 'ask',
  ui_type: 'ask',
  ui_scroll: 'auto',
  open_app: 'ask'
}

export type ActionPayload = {
  task_add: { title: string; deadline: string | null; priority: string }
  task_update: { taskId: string; title: string; patch: { title?: string; deadline?: string | null; priority?: string } }
  task_done: { taskId: string; title: string; source: string }
  task_reopen: { taskId: string; title: string }
  task_delete: { taskId: string; title: string; source: string }
  task_snooze: { taskId: string; title: string; source: string; until: string }
  task_repeat: { title: string; weekdays: number[]; time: string; priority: string }
  open_path: { path: string }
  open_url: { url: string }
  calendar_block: { title: string; start: string; durationMin: number; workspaceId?: string; stepId?: string }
  create_file: { path: string; content: string; workspaceId?: string }
  compose_email: { to: string | null; subject: string; body: string; url: string }
  ui_press: { query: string; label: string; fingerprint: string }
  ui_type: { query: string; text: string; label: string; fingerprint: string }
  ui_scroll: { dy: number; fingerprint: string }
  open_app: { name: string; target: string }
}

export type ActionRequest<K extends ActionKind = ActionKind> = {
  [P in K]: { kind: P; payload: ActionPayload[P]; reason: string }
}[K]

export interface ActionPreview {
  id: string
  kind: ActionKind
  riskTier: RiskTier
  preview: string
  reason: string
  status: ActionStatus
}

const HTTP_URL = /\bhttps?:\/\/[^\s<>"'()]+/i
const FILE_PATH = /(?:file:\/\/|(?:~|\/|\.\/)[^\s<>"'()]+|[a-zA-Z]:[\\/][^\s<>"'()]+)/

export function isActionKind(value: string): value is ActionKind {
  return (ACTION_KINDS as readonly string[]).includes(value)
}

const UNDO_CHAT = /^(?:undo(?:\s+(?:that|last|it|this))?(?:\s+please)?|take that back|never ?mind that)\.?$/i

export function parseUndoQuery(message: string): boolean {
  return UNDO_CHAT.test(message.trim())
}

export function parseHttpUrl(text: string): string | null {
  const match = HTTP_URL.exec(text)
  if (!match) return null
  try {
    const url = new URL(match[0].replace(/[.,;:!?]+$/, ''))
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.toString()
  } catch {
    return null
  }
}

export function parseFilePath(text: string): string | null {
  const match = FILE_PATH.exec(text)
  if (!match) return null
  return match[0].replace(/^file:\/\//, '').replace(/[.,;:!?)]+$/, '') || null
}

/** A file or URL the user asked to open, not a guessed one. */
export function parseOpenRequest(message: string): { kind: 'open_url'; url: string } | { kind: 'open_path'; path: string } | null {
  if (!/\bopen\b/i.test(message)) return null
  const url = parseHttpUrl(message)
  if (url) return { kind: 'open_url', url }
  const path = parseFilePath(message)
  if (path) return { kind: 'open_path', path }
  return null
}

function blockLabel(startIso: string, durationMin: number): string {
  const start = new Date(startIso)
  const end = new Date(start.getTime() + durationMin * 60_000)
  const day = start.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
  const time = (date: Date) => date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).replace(':00', '')
  return `${day}, ${time(start)}–${time(end)}`
}

function fileName(path: string): string {
  const trimmed = path.replace(/[\\/]+$/, '')
  return trimmed.split(/[/\\]/).pop() || path
}

export function previewLine(kind: ActionKind, payload: unknown): string {
  const data = payload as Record<string, unknown>
  if (kind === 'open_url' && typeof data.url === 'string') {
    try {
      return `I will open ${new URL(data.url).hostname}`
    } catch {
      return `I will open ${data.url}`
    }
  }
  if (kind === 'open_path' && typeof data.path === 'string') return `I will open ${fileName(data.path)}`
  if (kind === 'calendar_block' && typeof data.title === 'string' && typeof data.start === 'string') {
    const minutes = typeof data.durationMin === 'number' ? data.durationMin : 60
    return `I will block ${blockLabel(data.start, minutes)} for ${data.title}`
  }
  if (kind === 'create_file' && typeof data.path === 'string') return `I will create ${fileName(data.path)}`
  if (kind === 'compose_email') {
    const to = typeof data.to === 'string' && data.to ? data.to : 'them'
    return `I will open a Gmail draft to ${to}`
  }
  if (kind === 'ui_press' && typeof data.label === 'string') return `I will press “${data.label}”`
  if (kind === 'ui_type' && typeof data.label === 'string') return `I will type into “${data.label}”`
  if (kind === 'ui_scroll') return Number(data.dy) < 0 ? 'I will scroll up' : 'I will scroll down'
  if (kind === 'open_app' && typeof data.name === 'string') return `I will open ${data.name}`
  if (kind === 'task_add' && typeof data.title === 'string') return `I will add “${data.title}”`
  if (typeof data.title === 'string') return `I will change “${data.title}”`
  return 'I will do that'
}
