import { resolveWhen } from '@shared/capture'
import { matchTasks } from '@shared/session'
import type { ChatReply } from '@shared/types'
import { routeVoice, type VoiceCommand, type VoiceRoute } from '@shared/voiceIntent'
import { buildBriefing, formatBriefing } from '@shared/briefing'
import { showSettingsWindow } from '../settings'
import { submit, undoLast } from './actions'
import { generate } from './ai'
import { perform } from './chat'
import { runDrive } from './drive'
import { isGoogleConnected } from './googleAuth'
import { fetchMessage, listRecentMessageIds } from './integrations/gmail'
import { forgetFacts, rememberFact, setMemoryRole } from './memoryStore'
import { currentSessionId, helpToChatReply, openBrief, startFromQuery } from './session'
import { deleteTask, getTask, listActive } from './taskStore'
import { lastVoiceTaskId } from './voiceMemory'

export type { VoiceRoute }

export interface VoiceDispatchOptions {
  userName?: string
  aboutMe?: string
}

function reply(text: string, extra: Partial<ChatReply> = {}): ChatReply {
  return { reply: text, actions: extra.actions ?? [], changed: extra.changed ?? false, ...extra }
}

async function runDone(query: string): Promise<ChatReply> {
  const match = matchTasks(query, listActive())
  if (match.kind === 'none') return reply("I couldn't find an open task like that.")
  if (match.kind === 'many') {
    const names = match.tasks.map((task) => task.title)
    return reply(`Which one: ${names.map((name) => `“${name}”`).join(' or ')}?`, {
      choose: match.tasks.map((task) => ({ id: task.id, title: task.title, deadline: task.deadline }))
    })
  }
  const result = await perform({ kind: 'done', task: match.task })
  if (result.pending) return reply(result.said, { pending: [result.pending] })
  return reply(result.said, { actions: result.changed ? [result.said] : [], changed: result.changed })
}

async function runSnooze(query: string, when: string): Promise<ChatReply> {
  const until = resolveWhen(when, new Date())
  if (!until || Date.parse(until) <= Date.now()) {
    return reply(`I need a time in the future to hide that until.`)
  }
  const match = matchTasks(query, listActive())
  if (match.kind === 'none') return reply("I couldn't tell which task you meant.")
  if (match.kind === 'many') {
    const names = match.tasks.map((task) => task.title)
    return reply(`Which one: ${names.map((name) => `“${name}”`).join(' or ')}?`, {
      choose: match.tasks.map((task) => ({ id: task.id, title: task.title, deadline: task.deadline }))
    })
  }
  const result = await perform({ kind: 'snooze', task: match.task, until })
  if (result.pending) return reply(result.said, { pending: [result.pending] })
  return reply(result.said, { actions: result.changed ? [result.said] : [], changed: result.changed })
}

async function runOpenBrief(): Promise<ChatReply> {
  const id = currentSessionId()
  if (!id) return reply('There’s no session open. Say “help me with X” first.')
  const pending = await openBrief(id)
  if (!pending) return reply('This session has no brief to open.')
  return reply(`${pending.preview}. Confirm in the overlay.`, { pending: [pending] })
}

async function runDelete(query: string): Promise<ChatReply> {
  if (query === 'both' || query === 'all') {
    const recent = listActive()
      .filter((task) => task.source === 'voice' && task.status === 'pending')
      .slice(0, query === 'all' ? 8 : 2)
    if (recent.length === 0) return reply("I couldn't find recent voice tasks to remove.")
    const said: string[] = []
    for (const task of recent) {
      const result = await perform({ kind: 'delete', task })
      if (result.changed) said.push(result.said)
    }
    return reply(said.join(' ') || 'Removed those.', { actions: said, changed: said.length > 0 })
  }
  if (!query) {
    const id = lastVoiceTaskId()
    const recent = id ? getTask(id) : null
    if (recent) {
      const result = await perform({ kind: 'delete', task: recent })
      if (result.pending) return reply(result.said, { pending: [result.pending] })
      return reply(result.said, { actions: result.changed ? [result.said] : [], changed: result.changed })
    }
  }
  const match = matchTasks(query, listActive())
  if (match.kind === 'none') return reply("I couldn't find an open task like that.")
  if (match.kind === 'many') {
    const names = match.tasks.map((task) => task.title)
    return reply(`Which one: ${names.map((name) => `“${name}”`).join(' or ')}?`, {
      choose: match.tasks.map((task) => ({ id: task.id, title: task.title, deadline: task.deadline }))
    })
  }
  const result = await perform({ kind: 'delete', task: match.task })
  if (result.pending) return reply(result.said, { pending: [result.pending] })
  return reply(result.said, { actions: result.changed ? [result.said] : [], changed: result.changed })
}

async function runMail(): Promise<ChatReply> {
  if (!isGoogleConnected()) {
    return reply('Gmail is not connected. Open Settings and connect Google, then ask me again.')
  }
  try {
    const ids = await listRecentMessageIds('in:inbox', 1)
    const latest = ids[0]
    if (!latest) return reply('Your inbox looks empty.')
    const { message } = await fetchMessage(latest.id)
    const body = message.body.replace(/\s+/g, ' ').trim().slice(0, 1500)
    const fallback = `Latest mail from ${message.sender || 'someone'}: ${message.subject || 'no subject'}.`
    try {
      const explained = await generate({
        purpose: 'chat',
        system:
          'You explain one email in two short sentences. Say who it is from, what they want, and any date or ask. Do not invent details. The mail stays on this Mac.',
        user: `From: ${message.sender}\nSubject: ${message.subject}\n\n${body}`,
        maxTokens: 180
      })
      return reply(explained.content.trim() || fallback)
    } catch {
      return reply(body ? `${fallback} ${body.slice(0, 240)}` : fallback)
    }
  } catch (err) {
    return reply((err as Error).message || 'I could not read Gmail just now.')
  }
}

async function runCommand(command: VoiceCommand): Promise<ChatReply> {
  if (command.type === 'done') return runDone(command.query)
  if (command.type === 'snooze') return runSnooze(command.query, command.when)
  if (command.type === 'delete') return runDelete(command.query)
  if (command.type === 'open-settings') {
    showSettingsWindow()
    return reply('Opened settings.')
  }
  if (command.type === 'undo') {
    const result = await undoLast()
    return reply(result.said, { actions: result.preview ? [result.said] : [], changed: Boolean(result.preview) })
  }
  if (command.type === 'briefing') return reply(formatBriefing(buildBriefing(listActive())))
  return runOpenBrief()
}

/** Carries out a non-add route. Screen capture stays on the existing pipeline. */
export async function dispatchVoice(text: string, _options: VoiceDispatchOptions = {}): Promise<ChatReply | null> {
  const route = routeVoice(text)
  return dispatchRoute(route, text)
}

async function dispatchRoute(route: VoiceRoute, text: string): Promise<ChatReply | null> {
  switch (route.kind) {
    case 'add':
    case 'chat':
    case 'screen-help':
    case 'screen-capture':
      return null
    case 'mail':
      return runMail()
    case 'correct': {
      const id = lastVoiceTaskId()
      const task = id ? getTask(id) : null
      if (task) deleteTask(task.id)
      else await undoLast()
      const removed = task ? `Removed “${task.title}”.` : 'Removed that.'
      if (route.then.kind === 'command' && route.then.command.type === 'undo') {
        return reply(removed, { changed: true })
      }
      if (route.then.kind === 'chat' || route.then.kind === 'add') {
        return reply(removed, { changed: Boolean(task) })
      }
      const next = await dispatchRoute(route.then, text)
      if (!next) return reply(removed, { changed: Boolean(task) })
      return reply(`${removed} ${next.reply}`.trim(), {
        actions: next.actions,
        changed: true,
        ...(next.pending ? { pending: next.pending } : {})
      })
    }
    case 'memory': {
      const intent = route.intent
      if (intent.kind === 'remember') {
        rememberFact(intent.fact)
        return reply(`I’ll remember: ${intent.fact}`)
      }
      if (intent.kind === 'forget') {
        const n = forgetFacts(intent.query)
        return reply(n ? `Forgot ${n} thing${n === 1 ? '' : 's'} about ${intent.query}.` : `I had nothing stored about ${intent.query}.`)
      }
      if (intent.kind === 'role') {
        setMemoryRole(intent.role)
        return reply(`I’ll treat you as a ${intent.role}.`)
      }
      return reply('I could not store that.')
    }
    case 'drive':
      return runDrive(route.intent)
    case 'session':
      return helpToChatReply(await startFromQuery(text, listActive()))
    case 'open': {
      const request =
        route.open.kind === 'open_url'
          ? { kind: 'open_url' as const, payload: { url: route.open.url }, reason: 'Asked by voice' }
          : { kind: 'open_path' as const, payload: { path: route.open.path }, reason: 'Asked by voice' }
      const result = await submit(request)
      if (result.status === 'proposed') {
        return reply(`${result.preview.preview}. Confirm in the overlay.`, { pending: [result.preview] })
      }
      return reply(result.said, { actions: result.status === 'done' ? [result.said] : [], changed: result.status === 'done' })
    }
    case 'command':
      return runCommand(route.command)
  }
}
