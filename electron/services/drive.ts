import { matchAxFrame, parseAxFramesResult } from '@shared/axFrames'
import { centerOf } from '@shared/overlayMarks'
import { fingerprintObservation, gateDrive, type DriveOp } from '@shared/desktopGate'
import { matchInstalledApp, resolveAppName } from '@shared/desktopCommands'
import { DRIVE_PLAN_MAX_OPS } from '@shared/drivePlan'
import { HelperError } from '@shared/helperProtocol'
import type { CompanionIntent } from '@shared/intent'
import { EXCLUDED_BUNDLE_IDS, EXCLUDED_WIN_PROCESSES } from '@shared/screenRead'
import type { ChatReply } from '@shared/types'
import { matchWorkflow, type WorkflowStep } from '@shared/workflows'
import { helperHas, helperReady, helperRequest } from '../native/helper'
import { hideGuidePointer, showGuidePointer } from '../pointer'
import { os } from '../platform'
import { cancelProposed, submit } from './actions'
import { loadConfig } from './config'
import { dryRunOnly, guideBlocks } from '@shared/companionMode'
import { planDriveOps } from './drivePlan'
import { listInstalledApps } from './installedApps'
import { listWorkflows, noteAppUse, noteDriveStep, saveWorkflow } from './memoryStore'
import { ScreenRefused } from './screenContext'

function reply(text: string, extra: Partial<ChatReply> = {}): ChatReply {
  return { reply: text, actions: extra.actions ?? [], changed: extra.changed ?? false, ...extra }
}

async function observe() {
  if (!helperReady() || !helperHas('ax')) {
    throw new HelperError('unavailable', 'Drive needs the helper so it can see on-screen controls.')
  }
  const raw = await helperRequest('ax.frames', {
    excludeBundleIds: [...EXCLUDED_BUNDLE_IDS, ...EXCLUDED_WIN_PROCESSES],
    maxFrames: 200
  })
  const result = parseAxFramesResult(raw)
  if (!result) throw new HelperError('no_window', 'The window did not return any controls.')
  if (result.excluded) throw new ScreenRefused(result.app ?? 'this app')
  return result
}

function opFromIntent(intent: CompanionIntent): DriveOp | null {
  if (intent.kind === 'drive-press') return { kind: 'press', query: intent.query }
  if (intent.kind === 'drive-type') return { kind: 'type', query: intent.query, text: intent.text }
  if (intent.kind === 'drive-scroll') return { kind: 'scroll', dy: intent.dy }
  return null
}

async function runOp(op: DriveOp): Promise<ChatReply> {
  const seen = await observe()
  const observation = {
    app: seen.app,
    bundleId: seen.bundleId,
    windowId: seen.windowId ?? null,
    frames: seen.frames
  }
  const fingerprint = fingerprintObservation(observation)
  const verdict = gateDrive({ mode: 'drive', op, observation, fingerprint })
  if (verdict.target) showGuidePointer(verdict.target.label, verdict.target.frame)
  if (verdict.status === 'deny') {
    hideGuidePointer()
    return reply(verdict.reason)
  }

  if (op.kind === 'scroll') {
    const result = await submit({
      kind: 'ui_scroll',
      payload: { dy: op.dy, fingerprint },
      reason: 'Asked to scroll'
    })
    if (result.status === 'proposed') {
      return reply(`${result.preview.preview}. Confirm in the overlay.`, { pending: [result.preview] })
    }
    return reply(result.said, { changed: result.status === 'done' })
  }

  const result =
    op.kind === 'type'
      ? await submit({
          kind: 'ui_type',
          payload: { query: op.query, text: op.text, label: verdict.target?.label ?? op.query, fingerprint },
          reason: verdict.reason
        })
      : await submit({
          kind: 'ui_press',
          payload: { query: op.query, label: verdict.target?.label ?? op.query, fingerprint },
          reason: verdict.reason
        })
  if (result.status === 'proposed') {
    return reply(`${result.preview.preview}. Confirm in the overlay.`, { pending: [result.preview] })
  }
  return reply(result.said, { changed: result.status === 'done' })
}

async function runSearch(query: string): Promise<ChatReply> {
  const seen = await observe()
  const field = matchAxFrame('search', seen.frames) ?? matchAxFrame('find', seen.frames)
  if (field) {
    return runOp({ kind: 'type', query: field.label, text: query })
  }
  if (!helperHas('drive')) {
    return reply('This helper build cannot search the window. Rebuild it with ./dev npm run helper.')
  }
  await helperRequest('ui.find', { query })
  return reply(`Searched for “${query}”.`, { changed: true })
}

async function replayWorkflow(name: string, steps: WorkflowStep[]): Promise<ChatReply> {
  const pending = []
  const said: string[] = []
  for (const step of steps.slice(0, DRIVE_PLAN_MAX_OPS)) {
    if (step.kind === 'open' && step.name) {
      const opened = await runDrive({ kind: 'open-app', name: step.name })
      said.push(opened.reply)
      if (opened.pending) pending.push(...opened.pending)
      continue
    }
    if (step.kind === 'scroll') {
      const result = await runOp({ kind: 'scroll', dy: step.dy ?? 3 })
      said.push(result.reply)
      if (result.pending) pending.push(...result.pending)
      continue
    }
    if (step.kind === 'type' && step.query && step.text) {
      const result = await runOp({ kind: 'type', query: step.query, text: step.text })
      said.push(result.reply)
      if (result.pending) pending.push(...result.pending)
      continue
    }
    if (step.kind === 'press' && step.query) {
      const result = await runOp({ kind: 'press', query: step.query })
      said.push(result.reply)
      if (result.pending) pending.push(...result.pending)
    }
  }
  return reply(said.join(' ') || `Ran ${name}.`, { pending, changed: pending.length === 0 })
}

export async function runDrive(intent: CompanionIntent): Promise<ChatReply> {
  const mode = loadConfig().companionMode
  const acting =
    intent.kind !== 'stop' &&
    intent.kind !== 'guide-clear' &&
    intent.kind !== 'guide-draw' &&
    intent.kind !== 'drive-move'
  if (guideBlocks(mode) && acting) {
    if (intent.kind === 'drive-press' || intent.kind === 'drive-type' || intent.kind === 'search') {
      const query = 'query' in intent ? intent.query : ''
      if (query && loadConfig().screenReading) {
        try {
          const seen = await observe()
          const hit = matchAxFrame(query, seen.frames)
          if (hit) {
            showGuidePointer(hit.label, hit.frame)
            return reply(`“${hit.label}” is here. I only pointed.`)
          }
        } catch {
          /* Guide still refuses the click. */
        }
      }
    }
    return reply('Guide points and never clicks.')
  }
  if (dryRunOnly(mode) && acting) {
    return reply(`Dry-run: would run ${intent.kind}.`)
  }

  const needsScreen =
    intent.kind !== 'open-app' &&
    intent.kind !== 'stop' &&
    intent.kind !== 'new-tab' &&
    intent.kind !== 'web-search' &&
    intent.kind !== 'guide-clear'
  if (needsScreen && !loadConfig().screenReading) {
    return reply(
      'Read the screen is off. Open Settings → Capture and turn on Read the screen. Then I can point, draw, move, click, type or scroll.'
    )
  }
  if (intent.kind === 'stop' || intent.kind === 'guide-clear') {
    hideGuidePointer()
    cancelProposed()
    return reply(intent.kind === 'guide-clear' ? 'Cleared the drawings.' : 'Stopped.')
  }

  if (intent.kind === 'new-tab') {
    if (!helperHas('drive')) return reply('This helper build cannot open a tab. Rebuild it with ./dev npm run helper.')
    const mods = os === 'win' ? ['ctrl'] : ['cmd']
    await helperRequest('ui.hotkey', { key: 't', mods })
    return reply('Opened a new tab.', { changed: true })
  }

  if (intent.kind === 'web-search') {
    const q = encodeURIComponent(intent.query)
    const url =
      intent.engine === 'google' ? `https://www.google.com/search?q=${q}` : `https://duckduckgo.com/?q=${q}`
    const result = await submit({
      kind: 'open_url',
      payload: { url },
      reason: 'Asked to search the web'
    })
    if (result.status === 'proposed') {
      return reply(`${result.preview.preview}. Confirm in the overlay.`, { pending: [result.preview] })
    }
    return reply(result.said, { actions: result.status === 'done' ? [result.said] : [], changed: result.status === 'done' })
  }

  if (intent.kind === 'open-app') {
    const workflow =
      matchWorkflow(intent.name, listWorkflows()) ?? matchWorkflow(`open ${intent.name}`, listWorkflows())
    if (workflow) return replayWorkflow(workflow.name, workflow.steps)
    const target = resolveAppName(intent.name, os) ?? matchInstalledApp(intent.name, listInstalledApps())
    if (!target) return reply(`I can’t find an app called ${intent.name}.`)
    const result = await submit({
      kind: 'open_app',
      payload: { name: intent.name, target },
      reason: 'Asked to open an app'
    })
    if (result.status === 'proposed') {
      return reply(`${result.preview.preview}. Confirm in the overlay.`, { pending: [result.preview] })
    }
    noteAppUse(intent.name)
    return reply(result.said, { actions: result.status === 'done' ? [result.said] : [], changed: result.status === 'done' })
  }

  try {
    if (intent.kind === 'search') return runSearch(intent.query)

    if (intent.kind === 'guide-draw' || intent.kind === 'drive-move') {
      const seen = await observe()
      const hit = matchAxFrame(intent.query, seen.frames)
      if (!hit) {
        hideGuidePointer()
        return reply(`I can’t see “${intent.query}” on this window.`)
      }
      const shape = intent.kind === 'guide-draw' ? intent.shape : 'arrow'
      showGuidePointer(hit.label, hit.frame, shape)
      if (intent.kind === 'guide-draw') {
        return reply(`Drew a ${intent.shape} on “${hit.label}”. I only pointed.`)
      }
      if (!helperHas('drive')) return reply('This helper build cannot move the cursor. Rebuild it with ./dev npm run helper.')
      const at = centerOf(hit.frame)
      await helperRequest('ui.move', { x: Math.round(at.x), y: Math.round(at.y) })
      return reply(`Moved to “${hit.label}”.`, { changed: true })
    }

    if (intent.kind === 'drive-plan') {
      const seen = await observe()
      const ops = await planDriveOps({
        utterance: 'do this',
        app: seen.app,
        labels: seen.frames.map((frame) => frame.label)
      })
      if (!ops?.length) return reply('I could not plan a safe action on this window. Name the control, like “click Export”.')
      let last = reply('Nothing to do.')
      for (const op of ops.slice(0, DRIVE_PLAN_MAX_OPS)) {
        last = await runOp(op)
        if (last.pending?.length) return last
      }
      return last
    }

    const op = opFromIntent(intent)
    if (!op) return reply('I cannot do that on the window.')
    return runOp(op)
  } catch (err) {
    hideGuidePointer()
    if (err instanceof ScreenRefused || err instanceof HelperError) return reply(err.message)
    throw err
  }
}

export async function executeDriveAction(
  kind: 'ui_press' | 'ui_type' | 'ui_scroll' | 'open_app',
  payload: Record<string, unknown>
): Promise<{ said: string }> {
  if (kind === 'open_app') {
    const { openApp } = await import('./openApp')
    const name = String(payload.name ?? '')
    await openApp(String(payload.target ?? name))
    noteAppUse(name)
    noteDriveStep(`open:${name}`)
    return { said: `Opened ${name}.` }
  }

  const seen = await observe()
  const observation = {
    app: seen.app,
    bundleId: seen.bundleId,
    windowId: seen.windowId ?? null,
    frames: seen.frames
  }
  const fingerprint = fingerprintObservation(observation)
  const approved = typeof payload.fingerprint === 'string' ? payload.fingerprint : null

  if (kind === 'ui_scroll') {
    const verdict = gateDrive({
      mode: 'drive',
      op: { kind: 'scroll', dy: Number(payload.dy ?? 3) },
      observation,
      fingerprint,
      approvedFingerprint: approved
    })
    if (verdict.status === 'deny') throw new Error(verdict.reason)
    await helperRequest('ui.scroll', { dy: Number(payload.dy ?? 3) })
    noteDriveStep(`scroll:${Number(payload.dy ?? 3)}`)
    return { said: 'Scrolled.' }
  }

  const query = String(payload.query ?? payload.label ?? '')
  const op: DriveOp =
    kind === 'ui_type'
      ? { kind: 'type', query, text: String(payload.text ?? '') }
      : { kind: 'press', query }
  const verdict = gateDrive({
    mode: 'drive',
    op,
    observation,
    fingerprint,
    approvedFingerprint: approved
  })
  if (verdict.status === 'deny' || !verdict.target) throw new Error(verdict.reason)
  if (kind === 'ui_type') {
    await helperRequest('ui.type', { label: verdict.target.label, role: verdict.target.role, text: String(payload.text ?? '') })
    hideGuidePointer()
    noteDriveStep(`type:${verdict.target.label}`)
    return { said: `Typed into “${verdict.target.label}”.` }
  }
  await helperRequest('ui.press', { label: verdict.target.label, role: verdict.target.role })
  hideGuidePointer()
  const learned = noteDriveStep(`press:${verdict.target.label}`)
  if (learned) saveWorkflow(learned.name, learned.steps)
  return { said: `Pressed “${verdict.target.label}”.` }
}

export { matchAxFrame }
