import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import { app } from 'electron'
import { z } from 'zod'
import { PREP_LEAD_HOURS } from '@shared/calendarPrep'
import { findEvidence } from '@shared/evidence'
import { parseFilePath, parseHttpUrl } from '@shared/actions'
import { matchTasks, matchWorkspaces, parseHelpQuery, placeBlocks, verifyTruthLines } from '@shared/session'
import type { BusySlot, DraftStep, SessionState, SessionView, TaskChoice, TruthLine, WorkspaceItem } from '@shared/session'
import {
  fallbackKit,
  followUpEmail,
  gmailComposeUrl,
  looksLikeCode,
  studySafe,
  uniquePath,
  type KitFile
} from '@shared/startKit'
import { similarity } from '@shared/similarity'
import type { ActionPreview } from '@shared/actions'
import type { ChatReply, Task } from '@shared/types'
import { generate } from './ai'
import { submit } from './actions'
import { loadConfig } from './config'
import { getMemoryRole } from './memoryStore'
import { embed } from './ollama'
import {
  CONSTRAINT_MAX_TOKENS,
  CONSTRAINT_SCHEMA,
  KIT_MAX_TOKENS,
  KIT_SCHEMA,
  PLAN_SCHEMA,
  TRUTH_MAX_TOKENS,
  TRUTH_SCHEMA,
  buildConstraintPrompt,
  buildKitPrompt,
  buildPlanPrompt,
  buildTruthPrompt,
  formatConstraintList
} from '../../prompts/session'
import { indexFolder, searchFolder } from './fileIndex'
import { getTask, getTaskStore, listActive } from './taskStore'
import { nearestExamples } from './vectorStore'
import {
  addWorkspaceItem,
  closeOpenWorkspaceForTask,
  closeWorkspace,
  createWorkspace,
  getWorkspace,
  knownSourceRefs,
  listOpenWorkspaces,
  listPlanSteps,
  listWorkspaceItems,
  markStepAccepted,
  replacePlanSteps,
  setItemRemoved,
  setWorkspaceFolder,
  setWorkspaceSummary,
  workspaceForTask
} from './workspaceStore'

export type { SessionView, TaskChoice }

const RawTruth = z.object({
  lines: z.array(
    z.object({
      text: z.string(),
      quote: z.string(),
      source: z.string()
    })
  )
})

const RawPlan = z.object({
  steps: z.array(
    z.object({
      title: z.string(),
      estimateMin: z.number().finite(),
      dependsOn: z.array(z.string()).nullish()
    })
  )
})

let currentId: string | null = null
let pendingChoice: TaskChoice[] | null = null

export function currentSessionId(): string | null {
  return currentId
}

export function sessionView(id = currentId): SessionView | null {
  if (!id) return null
  const workspace = getWorkspace(id)
  if (!workspace || workspace.status === 'closed') {
    if (id === currentId) currentId = null
    return null
  }
  const task = workspace.taskId ? getTask(workspace.taskId) : null
  return {
    workspace,
    items: listWorkspaceItems(id),
    steps: listPlanSteps(id),
    task: task ? { id: task.id, title: task.title, deadline: task.deadline } : null
  }
}

export function hideSession(): SessionView | null {
  currentId = null
  pendingChoice = null
  return null
}

export function pendingChoices(): TaskChoice[] | null {
  return pendingChoice
}

export function sessionState(): SessionState {
  return {
    view: sessionView(),
    choose: pendingChoice,
    open: listOpenWorkspaces().map((workspace) => ({ id: workspace.id, title: workspace.title }))
  }
}

export async function startFromTask(taskId: string): Promise<SessionView> {
  pendingChoice = null
  const existing = workspaceForTask(taskId)
  if (existing) {
    currentId = existing.id
    return sessionView(existing.id)!
  }
  const task = getTask(taskId)
  if (!task) throw new Error('That task is gone.')
  const workspace = createWorkspace({ title: task.title, taskId: task.id })
  currentId = workspace.id
  seedParentItem(workspace.id, task)
  await gatherPack(workspace.id, task)
  await fillTruth(workspace.id, task)
  await fillPlan(workspace.id, task)
  return sessionView(workspace.id)!
}

export async function resumeWorkspace(id: string): Promise<SessionView> {
  const workspace = getWorkspace(id)
  if (!workspace) throw new Error('That session is gone.')
  currentId = id
  return sessionView(id)!
}

export type HelpResult =
  | { kind: 'session'; view: SessionView }
  | { kind: 'kit'; view: SessionView; pending: ActionPreview[] }
  | { kind: 'choose'; prompt: string; options: TaskChoice[] }
  | { kind: 'none'; reply: string }

export async function startFromQuery(message: string, tasks = listActive()): Promise<HelpResult> {
  const help = parseHelpQuery(message)
  if (!help) return { kind: 'none', reply: 'Name a task to start a session.' }

  pendingChoice = null

  if (help.intent === 'kit') {
    return runKitQuery(help.target, tasks)
  }

  if (help.intent === 'resume' || help.target) {
    const open = matchWorkspaces(help.target, listOpenWorkspaces())
    if (open.length === 1) {
      return { kind: 'session', view: await resumeWorkspace(open[0]!.id) }
    }
    if (open.length > 1) {
      pendingChoice = open.map((workspace) => ({ id: workspace.id, title: workspace.title, deadline: null }))
      return { kind: 'choose', prompt: 'Which one?', options: pendingChoice }
    }
  }

  const match = matchTasks(help.target, tasks)
  if (match.kind === 'one') {
    return { kind: 'session', view: await startFromTask(match.task.id) }
  }
  if (match.kind === 'many') {
    pendingChoice = match.tasks.map((task) => ({ id: task.id, title: task.title, deadline: task.deadline }))
    return {
      kind: 'choose',
      prompt: 'Which one?',
      options: pendingChoice
    }
  }
  if (!help.target) {
    return { kind: 'none', reply: 'Name the task to work on, like “help me with DBMS”.' }
  }
  return { kind: 'none', reply: `I couldn't find a task like “${help.target}”. Name it from the list.` }
}

export async function addUserItem(workspaceId: string, raw: string): Promise<SessionView> {
  const text = raw.trim()
  if (!text) return sessionView(workspaceId)!
  const path = parseFilePath(text)
  if (path) {
    addWorkspaceItem({
      workspaceId,
      kind: 'file',
      sourceRef: `file:${path}`,
      title: basename(path),
      snippet: path,
      body: path,
      addedBy: 'user'
    })
  } else {
    addWorkspaceItem({
      workspaceId,
      kind: 'note',
      sourceRef: `note:${text.slice(0, 40)}`,
      title: text.slice(0, 80),
      snippet: text.slice(0, 280),
      body: text,
      addedBy: 'user'
    })
  }
  const task = getWorkspace(workspaceId)?.taskId ? getTask(getWorkspace(workspaceId)!.taskId!) : null
  if (task) {
    await fillTruth(workspaceId, task)
    await fillPlan(workspaceId, task)
  }
  return sessionView(workspaceId)!
}

export function removeItem(itemId: string): SessionView | null {
  setItemRemoved(itemId, true)
  return sessionView()
}

export async function acceptPlan(workspaceId: string): Promise<{ view: SessionView; pending: number }> {
  const workspace = getWorkspace(workspaceId)
  if (!workspace) throw new Error('That session is gone.')
  const steps = listPlanSteps(workspaceId).filter((step) => step.status === 'proposed')
  let pending = 0
  for (const step of steps) {
    const added = await submit({
      kind: 'task_add',
      payload: {
        title: `${workspace.title}: ${step.title}`,
        deadline: step.blockEnd ?? (workspace.taskId ? getTask(workspace.taskId)?.deadline ?? null : null),
        priority: 'medium'
      },
      reason: `Accepted plan for ${workspace.title}`
    })
    const taskId = added.status === 'done' ? listActive().find((task) => task.title === `${workspace.title}: ${step.title}`)?.id ?? null : null
    markStepAccepted(step.id, { taskId })
    if (step.blockStart && step.estimateMin) {
      const block = await submit({
        kind: 'calendar_block',
        payload: {
          title: `${workspace.title}: ${step.title}`,
          start: step.blockStart,
          durationMin: step.estimateMin,
          workspaceId,
          stepId: step.id
        },
        reason: `Accepted plan for ${workspace.title}`
      })
      if (block.status === 'proposed') pending++
    }
  }
  return { view: sessionView(workspaceId)!, pending }
}

export function dismissWorkspace(id: string): void {
  closeWorkspace(id)
  if (currentId === id) currentId = null
}

export function closeSessionForTask(taskId: string): boolean {
  const closed = closeOpenWorkspaceForTask(taskId)
  if (closed && currentId === closed) {
    currentId = null
    pendingChoice = null
  }
  return Boolean(closed)
}

export function linkFolder(workspaceId: string, folder: string): SessionView {
  setWorkspaceFolder(workspaceId, folder)
  if (!currentId) currentId = workspaceId
  void indexFolder('workspace', workspaceId, folder, { embedModel: loadConfig().embeddingModel }).catch((err) =>
    console.warn('[index]', (err as Error).message)
  )
  void pullNotes(workspaceId, folder).catch((err) => console.warn('[index]', (err as Error).message))
  return sessionView(workspaceId)!
}

async function pullNotes(workspaceId: string, folder: string): Promise<void> {
  const workspace = getWorkspace(workspaceId)
  if (!workspace) return
  const hits = await searchFolder(workspace.title, folder, { embedModel: loadConfig().embeddingModel, limit: 4 })
  const known = new Set(listWorkspaceItems(workspaceId).map((item) => item.sourceRef))
  for (const hit of hits) {
    const ref = `file:${hit.path}`
    if (known.has(ref)) continue
    addWorkspaceItem({
      workspaceId,
      kind: 'file',
      sourceRef: ref,
      title: hit.path.split(/[/\\]/).pop() || hit.path,
      snippet: hit.text.slice(0, 120),
      body: hit.text,
      addedBy: 'auto'
    })
    known.add(ref)
  }
}

async function runKitQuery(target: string, tasks: Task[]): Promise<HelpResult> {
  if (!target && currentId) {
    const kit = await startKit(currentId)
    return { kind: 'kit', view: kit.view, pending: kit.pending }
  }
  if (!target) {
    const open = listOpenWorkspaces()
    if (open.length === 1) {
      const kit = await startKit(open[0]!.id)
      return { kind: 'kit', view: kit.view, pending: kit.pending }
    }
  }
  const opened = await startFromQuery(target ? `help me with ${target}` : 'help me', tasks)
  if (opened.kind !== 'session') return opened
  const kit = await startKit(opened.view.workspace.id)
  return { kind: 'kit', view: kit.view, pending: kit.pending }
}

export async function startKit(workspaceId: string): Promise<{ view: SessionView; pending: ActionPreview[] }> {
  const workspace = getWorkspace(workspaceId)
  if (!workspace || workspace.status === 'closed') throw new Error('That session is gone.')
  currentId = workspaceId
  const folder = ensureFolder(workspaceId)
  const task = workspace.taskId ? getTask(workspace.taskId) : null
  const items = listWorkspaceItems(workspaceId)
  const truth = workspace.summary.map((line) => line.text)
  const pack = items.map((item) => `${item.title}\n${item.body}`).join('\n')
  const includeSkeleton = looksLikeCode(workspace.title, pack)
  const constraints = await listConstraints(
    workspace.title,
    items.map((item) => ({ id: item.id, title: item.title, body: item.body || item.snippet || item.title }))
  )
  let files = fallbackKit({
    title: workspace.title,
    deadline: task?.deadline ?? null,
    truth,
    includeSkeleton
  })
  try {
    const prompt = buildKitPrompt({
      title: workspace.title,
      deadline: task?.deadline ?? null,
      truth: truth.map((line) => `- ${line}`).join('\n'),
      includeSkeleton,
      constraints,
      role: getMemoryRole()
    })
    const result = await generate({
      purpose: 'chat',
      system: prompt.system,
      user: prompt.user,
      schema: KIT_SCHEMA,
      maxTokens: KIT_MAX_TOKENS
    })
    const parsed = RawKit.safeParse(JSON.parse(result.content))
    if (parsed.success) {
      const next: KitFile[] = []
      if (studySafe(parsed.data.checklist, 'checklist')) {
        next.push({ kind: 'checklist', filename: 'checklist.md', content: parsed.data.checklist })
      }
      if (studySafe(parsed.data.outline, 'outline')) {
        next.push({ kind: 'outline', filename: 'outline.md', content: parsed.data.outline })
      }
      if (includeSkeleton && parsed.data.skeleton && studySafe(parsed.data.skeleton.content, 'skeleton')) {
        next.push({
          kind: 'skeleton',
          filename: basename(parsed.data.skeleton.filename) || 'starter.md',
          content: parsed.data.skeleton.content
        })
      }
      if (next.length > 0) files = files.map((file) => next.find((item) => item.kind === file.kind) ?? file)
    }
  } catch {
    // Fallback kit is already study-mode.
  }
  const pending: ActionPreview[] = []
  for (const file of files) {
    const path = uniquePath(folder, file.filename, existsSync)
    const result = await submit({
      kind: 'create_file',
      payload: { path, content: file.content, workspaceId },
      reason: `Start kit for ${workspace.title}`
    })
    if (result.status === 'proposed') pending.push(result.preview)
  }
  const brief = await openBrief(workspaceId)
  if (brief) pending.push(brief)
  return { view: sessionView(workspaceId)!, pending }
}

export function ensureFolder(workspaceId: string): string {
  const workspace = getWorkspace(workspaceId)
  if (!workspace) throw new Error('That session is gone.')
  if (workspace.folder && workspace.folder.trim()) {
    mkdirSync(workspace.folder, { recursive: true })
    return workspace.folder
  }
  const dir = join(app.getPath('userData'), 'sessions', workspace.id)
  mkdirSync(dir, { recursive: true })
  setWorkspaceFolder(workspaceId, dir)
  return dir
}

export async function openBrief(workspaceId: string): Promise<ActionPreview | null> {
  const view = sessionView(workspaceId)
  if (!view) return null
  const file = view.items.find((item) => item.kind === 'file' && item.sourceRef?.startsWith('file:'))
  if (file) {
    const path = file.sourceRef!.slice('file:'.length)
    const result = await submit({
      kind: 'open_path',
      payload: { path },
      reason: `Open the brief for ${view.workspace.title}`
    })
    return result.status === 'proposed' ? result.preview : null
  }
  const urlItem = view.items.find((item) => parseHttpUrl(`${item.sourceRef ?? ''} ${item.snippet} ${item.body}`))
  const url =
    (urlItem ? parseHttpUrl(`${urlItem.sourceRef ?? ''} ${urlItem.snippet} ${urlItem.body}`) : null) ??
    (view.task ? getTask(view.task.id)?.sourceUrl : null)
  if (url && parseHttpUrl(url)) {
    const result = await submit({
      kind: 'open_url',
      payload: { url: parseHttpUrl(url)! },
      reason: `Open the brief for ${view.workspace.title}`
    })
    return result.status === 'proposed' ? result.preview : null
  }
  return null
}

export async function composeFollowup(workspaceId: string): Promise<ActionPreview | null> {
  const view = sessionView(workspaceId)
  if (!view) return null
  const task = view.task ? getTask(view.task.id) : null
  const draft = followUpEmail({ title: view.workspace.title, to: task?.people[0] ?? null })
  const url = gmailComposeUrl(draft)
  const result = await submit({
    kind: 'compose_email',
    payload: { to: draft.to, subject: draft.subject, body: draft.body, url },
    reason: `Follow up about ${view.workspace.title}`
  })
  return result.status === 'proposed' ? result.preview : null
}

const RawKit = z.object({
  checklist: z.string(),
  outline: z.string(),
  skeleton: z
    .object({
      filename: z.string(),
      content: z.string()
    })
    .nullish()
})

function seedParentItem(workspaceId: string, task: Task): void {
  const body = [task.title, task.evidence, task.rawContext].filter(Boolean).join('\n')
  addWorkspaceItem({
    workspaceId,
    kind: 'task',
    sourceRef: `task:${task.id}`,
    title: task.title,
    snippet: task.evidence ?? task.title,
    body,
    addedBy: 'auto'
  })
}

async function gatherPack(workspaceId: string, task: Task): Promise<void> {
  const seen = knownSourceRefs(workspaceId)
  const query = `${task.title}\n${task.evidence ?? ''}`
  const fromMail = await relatedMail(query)
  for (const example of fromMail) {
    const ref = example.sourceId ? `gmail:${example.sourceId}` : `example:${example.id}`
    if (seen.has(ref)) continue
    seen.add(ref)
    addWorkspaceItem({
      workspaceId,
      kind: 'email',
      sourceRef: ref,
      title: example.title,
      snippet: example.snippet,
      body: example.body,
      addedBy: 'auto'
    })
  }
  for (const event of relatedEvents(task, listActive())) {
    const ref = `event:${event.id}`
    if (seen.has(ref)) continue
    seen.add(ref)
    addWorkspaceItem({
      workspaceId,
      kind: 'event',
      sourceRef: ref,
      title: event.title,
      snippet: event.deadline ? `Due ${event.deadline}` : event.title,
      body: [event.title, event.rawContext, event.evidence].filter(Boolean).join('\n'),
      addedBy: 'auto'
    })
  }
}

async function relatedMail(query: string): Promise<{ id: number; sourceId: string | null; title: string; snippet: string; body: string }[]> {
  const found = new Map<number, { id: number; sourceId: string | null; title: string; snippet: string; body: string; score: number }>()
  const rows = getTaskStore()
    .prepare<[], { id: number; message: string; source_id: string | null }>(
      `SELECT id, message, source_id FROM examples ORDER BY created_at DESC LIMIT 80`
    )
    .all()
  for (const row of rows) {
    const score = similarity(query, row.message)
    if (score < 0.18) continue
    found.set(row.id, mailItem(row, score))
  }
  try {
    const vector = await embed(query.slice(0, 800), undefined, 'query')
    for (const neighbour of nearestExamples(getTaskStore(), vector, 5)) {
      const score = 1 - neighbour.distance
      const current = found.get(neighbour.id)
      if (current && current.score >= score) continue
      found.set(neighbour.id, mailItem({ id: neighbour.id, message: neighbour.message, source_id: null }, score))
    }
  } catch {
    // Embeddings are optional; keyword hits still make a pack.
  }
  return [...found.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ score: _score, ...item }) => item)
}

function mailItem(
  row: { id: number; message: string; source_id: string | null },
  score: number
): { id: number; sourceId: string | null; title: string; snippet: string; body: string; score: number } {
  const first = row.message.split('\n').find((line) => line.trim()) ?? 'Mail'
  return {
    id: row.id,
    sourceId: row.source_id,
    title: first.replace(/^Subject:\s*/i, '').slice(0, 80),
    snippet: row.message.replace(/\s+/g, ' ').slice(0, 220),
    body: row.message,
    score
  }
}

function relatedEvents(task: Task, tasks: Task[]): Task[] {
  return tasks
    .filter((item) => item.id !== task.id && (item.source === 'gcalendar' || item.source === 'acalendar'))
    .filter((item) => similarity(task.title, item.title) >= 0.3 || titleOverlap(task.title, item.title))
    .slice(0, 3)
}

function titleOverlap(a: string, b: string): boolean {
  const left = a.toLowerCase().split(/\W+/).filter((word) => word.length >= 4)
  const right = b.toLowerCase()
  return left.some((word) => right.includes(word))
}


const RawConstraints = z.object({
  constraints: z.array(
    z.object({
      type: z.enum(['deliverable', 'prohibition', 'limit', 'submission', 'integrity']),
      text: z.string(),
      quote: z.string()
    })
  )
})

async function listConstraints(
  title: string,
  sources: { id: string; title: string; body: string }[]
): Promise<string> {
  if (sources.length === 0) return ''
  try {
    const prompt = buildConstraintPrompt({ title, sources })
    const result = await generate({
      purpose: 'chat',
      system: prompt.system,
      user: prompt.user,
      schema: CONSTRAINT_SCHEMA,
      maxTokens: CONSTRAINT_MAX_TOKENS
    })
    const parsed = RawConstraints.safeParse(JSON.parse(result.content))
    if (!parsed.success) return ''
    return formatConstraintList(parsed.data.constraints)
  } catch {
    return ''
  }
}

async function fillTruth(workspaceId: string, task: Task): Promise<void> {
  const items = listWorkspaceItems(workspaceId)
  const sources = items.map((item) => ({ id: item.id, title: item.title, body: item.body || item.snippet || item.title }))
  let lines: TruthLine[] = fallbackTruth(task, items)
  try {
    const prompt = buildTruthPrompt({ title: task.title, deadline: task.deadline, sources, role: getMemoryRole() })
    const result = await generate({
      purpose: 'chat',
      system: prompt.system,
      user: prompt.user,
      schema: TRUTH_SCHEMA,
      maxTokens: TRUTH_MAX_TOKENS
    })
    const parsed = RawTruth.safeParse(JSON.parse(result.content))
    if (parsed.success) lines = [...lines, ...parsed.data.lines]
  } catch {
    // Deterministic lines still make a summary when the model is away.
  }
  setWorkspaceSummary(workspaceId, verifyTruthLines(dedupeLines(lines), items))
}

function fallbackTruth(task: Task, items: WorkspaceItem[]): TruthLine[] {
  const parent = items.find((item) => item.kind === 'task')
  if (!parent) return []
  const lines: TruthLine[] = []
  if (task.deadline && (task.evidence || task.title)) {
    const quote = task.evidence || task.title
    const evidence = findEvidence(quote, parent.body || parent.title, task.title)
    if (evidence.verified && evidence.quote) {
      lines.push({
        text: `Due ${new Date(task.deadline).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`,
        quote: evidence.quote,
        source: parent.id
      })
    }
  }
  if (task.evidence) {
    const evidence = findEvidence(task.evidence, parent.body || parent.title, task.title)
    if (evidence.verified && evidence.quote) {
      lines.push({ text: 'Required in the source', quote: evidence.quote, source: parent.id })
    }
  }
  return lines
}

function dedupeLines(lines: TruthLine[]): TruthLine[] {
  const seen = new Set<string>()
  const out: TruthLine[] = []
  for (const line of lines) {
    const key = line.text.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(line)
  }
  return out
}

async function fillPlan(workspaceId: string, task: Task): Promise<void> {
  const workspace = getWorkspace(workspaceId)
  const truth = (workspace?.summary ?? []).map((line) => `- ${line.text} (“${line.quote}”)`).join('\n')
  let drafts: DraftStep[] = [
    { title: 'Read the brief', estimateMin: 30, dependsOn: [] },
    { title: 'Outline the work', estimateMin: 45, dependsOn: ['Read the brief'] },
    { title: 'Draft a first pass', estimateMin: 90, dependsOn: ['Outline the work'] }
  ]
  try {
    const prompt = buildPlanPrompt({ title: task.title, deadline: task.deadline, truth, role: getMemoryRole() })
    const result = await generate({
      purpose: 'chat',
      system: prompt.system,
      user: prompt.user,
      schema: PLAN_SCHEMA,
      maxTokens: 400
    })
    const parsed = RawPlan.safeParse(JSON.parse(result.content))
    if (parsed.success && parsed.data.steps.length > 0) {
      drafts = parsed.data.steps.slice(0, 5).map((step) => ({
        title: step.title.trim(),
        estimateMin: step.estimateMin,
        dependsOn: step.dependsOn ?? []
      }))
    }
  } catch {
    // The outline above is already a study-mode start.
  }
  const config = loadConfig()
  const placed = placeBlocks(drafts.filter((step) => step.title), busySlots(listActive(), task), {
    now: new Date(),
    deadline: task.deadline ? new Date(task.deadline) : null,
    workStart: config.workHoursStart,
    workEnd: config.workHoursEnd
  })
  replacePlanSteps(
    workspaceId,
    placed.map((step, index) => ({
      id: randomUUID(),
      title: step.title,
      estimateMin: step.estimateMin,
      dependsOn: step.dependsOn,
      due: step.blockEnd,
      status: 'proposed' as const,
      taskId: null,
      calendarEventId: null,
      blockStart: step.blockStart,
      blockEnd: step.blockEnd,
      sortOrder: index
    }))
  )
}

function busySlots(tasks: Task[], ignore: Task): BusySlot[] {
  const slots: BusySlot[] = []
  for (const task of tasks) {
    if (task.id === ignore.id || !task.deadline) continue
    if (task.source !== 'gcalendar' && task.source !== 'acalendar') continue
    const meeting = Date.parse(task.deadline) + PREP_LEAD_HOURS * 3_600_000
    if (Number.isNaN(meeting)) continue
    slots.push({ start: meeting, end: meeting + 60 * 60_000 })
  }
  return slots
}

export function helpToChatReply(result: HelpResult): ChatReply {
  if (result.kind === 'session') {
    return {
      reply: `Opened “${result.view.workspace.title}”.`,
      actions: [`Session “${result.view.workspace.title}”`],
      changed: false,
      session: result.view
    }
  }
  if (result.kind === 'kit') {
    return {
      reply: `Start kit for “${result.view.workspace.title}”. Confirm the files in the overlay.`,
      actions: result.pending.map((item) => `${item.preview}. Confirm in the overlay.`),
      changed: false,
      session: result.view,
      pending: result.pending
    }
  }
  if (result.kind === 'choose') {
    const names = result.options.map((option) => option.title)
    return {
      reply: `Which one: ${names.map((name) => `“${name}”`).join(' or ')}?`,
      actions: [],
      changed: false,
      choose: result.options
    }
  }
  return { reply: result.reply, actions: [], changed: false }
}
