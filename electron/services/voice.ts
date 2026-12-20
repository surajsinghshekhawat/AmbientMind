import { resolveWhen } from '@shared/capture'
import { matchTasks } from '@shared/session'
import type { ChatReply } from '@shared/types'
import { routeVoice, type VoiceCommand, type VoiceRoute } from '@shared/voiceIntent'
import { buildBriefing, formatBriefing } from '@shared/briefing'
import { submit, undoLast } from './actions'
import { perform } from './chat'
import { currentSessionId, helpToChatReply, openBrief, startFromQuery } from './session'
import { listActive } from './taskStore'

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

async function runCommand(command: VoiceCommand): Promise<ChatReply> {
  if (command.type === 'done') return runDone(command.query)
  if (command.type === 'snooze') return runSnooze(command.query, command.when)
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
    case 'screen-help':
    case 'screen-capture':
      return null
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
