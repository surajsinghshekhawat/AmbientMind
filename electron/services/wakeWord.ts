import { isEchoOfReply } from '@shared/wakeEcho'
import { parseWakeUtterance } from '@shared/wakeWord'
import { IDLE_WAKE, advanceWake, type WakeSession } from '@shared/wakeSession'
import { SilenceGate } from '@shared/silence'
import { helperHas, onHelperEvent } from '../native/helper'
import { isQuickAddRecording } from '../quickAdd'
import { setWakeWindowListening } from '../wakeWindow'
import { loadConfig } from './config'
import {
  cancelLiveSpeech,
  cancelLiveSpeechAndWait,
  ensureSpeechStatus,
  speechEngine,
  startLiveSpeech,
  stopLiveSpeech
} from './liveSpeech'

export interface WakeHandlers {
  onListen: (heard: string, level: number) => void
  onCommand: (command: string) => void
  onDismiss: () => void
}

let enabled = false
let appleListening = false
let startingApple = false
let paused = false
let quiet = false
let lastPartial = ''
let lastLevel = 0
let lastLevelAt = 0
let loggedMic = false
let gate: SilenceGate | null = null
let handlers: WakeHandlers | null = null
let wired = false
let session: WakeSession = IDLE_WAKE
let lastSpokenReply = ''
let syncChain: Promise<void> = Promise.resolve()
let restartTimer: ReturnType<typeof setTimeout> | null = null
let watchdog: ReturnType<typeof setInterval> | null = null
/** Bumped whenever listen is stopped, so a start that finishes late cannot claim the mic. */
let listenGen = 0

export function rememberSpokenReply(text: string): void {
  lastSpokenReply = text
}

export function isWakeListening(): boolean {
  return enabled && !paused && !quiet && (appleListening || startingApple || speechEngine().engine !== 'apple')
}

export function setWakeQuiet(next: boolean): void {
  quiet = next
  void syncWake()
}

export function pauseWake(): void {
  paused = true
  void stopApple()
  setWakeWindowListening(false)
}

/** Stops the mic and waits until the helper has actually released it. */
export async function pauseWakeAndWait(): Promise<void> {
  paused = true
  setWakeWindowListening(false)
  await stopApple()
}

export function resumeWake(): void {
  paused = false
  void syncWake()
}

export function initWakeWord(next: WakeHandlers): void {
  handlers = next
  if (wired) return
  wired = true
  onHelperEvent('speech.partial', ({ text }) => {
    if (!appleListening) return
    lastPartial = text
    applyHeard(text, false)
  })
  onHelperEvent('speech.level', ({ rms }) => {
    if (!appleListening || !gate) return
    lastLevel = rms
    lastLevelAt = Date.now()
    if (!loggedMic) {
      loggedMic = true
      console.log('[wake] mic live')
    }
    if (session.phase === 'open' || parseWakeUtterance(lastPartial).matched) {
      handlers?.onListen(session.phase === 'open' ? lastPartial : parseWakeUtterance(lastPartial).command, rms)
    }
    if (gate.push(rms, Date.now())) void finishApple()
  })
  onHelperEvent('speech.error', ({ message }) => {
    if (!enabled || paused || quiet) return
    if (!appleListening && !startingApple) return
    console.warn('[wake] speech error; restarting listen:', message)
    appleListening = false
    startingApple = false
    gate = null
    listenGen += 1
    scheduleRestart()
  })
  armWatchdog()
}

export function applyWakeWord(on: boolean): void {
  enabled = on
  if (!on) {
    session = IDLE_WAKE
    handlers?.onDismiss()
  }
  void syncWake()
}

function wantListen(): boolean {
  return enabled && !paused && !quiet && !isQuickAddRecording()
}

function scheduleRestart(): void {
  if (restartTimer) return
  restartTimer = setTimeout(() => {
    restartTimer = null
    void syncWake()
  }, 250)
}

function armWatchdog(): void {
  if (watchdog) return
  watchdog = setInterval(() => {
    if (!appleListening || startingApple) return
    if (Date.now() - lastLevelAt < 2500) return
    console.warn('[wake] mic went quiet; restarting listen')
    appleListening = false
    gate = null
    listenGen += 1
    void cancelLiveSpeechAndWait().then(() => syncWake())
  }, 1000)
}

function syncWake(): Promise<void> {
  syncChain = syncChain.then(runSyncWake, runSyncWake)
  return syncChain
}

async function runSyncWake(): Promise<void> {
  if (!wantListen()) {
    await stopApple()
    setWakeWindowListening(false)
    return
  }
  await ensureSpeechStatus()
  if (!wantListen()) {
    await stopApple()
    setWakeWindowListening(false)
    return
  }
  if (speechEngine().engine === 'apple' && helperHas('speech')) {
    setWakeWindowListening(false)
    await startApple()
    return
  }
  await stopApple()
  setWakeWindowListening(true)
}

async function startApple(): Promise<void> {
  if (appleListening || startingApple) return
  const gen = ++listenGen
  startingApple = true
  lastPartial = ''
  lastLevel = 0
  lastLevelAt = Date.now()
  loggedMic = false
  try {
    await startLiveSpeech('AmbientMind', ['Ambi', 'Hey Ambi', 'ambi', 'hey ambi'])
    if (gen !== listenGen || !wantListen()) {
      await cancelLiveSpeechAndWait()
      return
    }
    appleListening = true
    gate = new SilenceGate({
      silenceMs: 1400,
      maxMs: session.phase === 'open' ? 120_000 : 180_000,
      threshold: 0.012
    })
    console.log('[wake] listening for Ambi')
  } catch (err) {
    appleListening = false
    console.warn('[wake] live speech failed; using Whisper:', err)
    setWakeWindowListening(true)
  } finally {
    if (gen === listenGen) startingApple = false
  }
}

async function stopApple(): Promise<void> {
  listenGen += 1
  startingApple = false
  const wasLive = appleListening
  appleListening = false
  gate = null
  if (wasLive || speechEngine().engine === 'apple') await cancelLiveSpeechAndWait()
}

async function finishApple(): Promise<void> {
  if (!appleListening) return
  appleListening = false
  gate = null
  let text = lastPartial
  try {
    text = (await stopLiveSpeech()) || lastPartial
  } catch {
    cancelLiveSpeech()
  }
  applyHeard(text, true)
  void syncWake()
}

function applyHeard(text: string, final: boolean): void {
  if (!enabled || paused || quiet || isQuickAddRecording()) return
  if (session.phase === 'open' && isEchoOfReply(text, lastSpokenReply)) return
  const next = advanceWake(session, text, { final })
  session = next.session
  if (next.action.type === 'ignore' && final && text.trim()) {
    console.log('[wake] ignored', JSON.stringify(text))
  }
  if (next.action.type === 'listen') {
    console.log('[wake] heard', JSON.stringify(text), final ? 'final' : 'partial')
    handlers?.onListen(next.action.heard, lastLevel)
  }
  if (next.action.type === 'run') handlers?.onCommand(next.action.command)
  if (next.action.type === 'dismiss') handlers?.onDismiss()
}

export function handleHeard(text: string): void {
  applyHeard(text, true)
}

export function closeWakeSession(): void {
  session = IDLE_WAKE
  handlers?.onDismiss()
}

export function isWakeSessionOpen(): boolean {
  return session.phase === 'open'
}

export function syncWakeFromConfig(): void {
  applyWakeWord(loadConfig().wakeWord)
}
