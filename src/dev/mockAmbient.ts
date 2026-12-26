import type { AmbientApi } from '../../electron/preload'
import type { ActionPreview } from '@shared/actions'
import { buildBriefing } from '@shared/briefing'
import type { Course } from '@shared/fileIndex'
import type { GuidePointer } from '@shared/axFrames'
import type { SessionState, SessionView } from '@shared/session'
import type { SkipEntry } from '@shared/skipLog'
import type { RecurrenceRule } from '@shared/recurrence'
import {
  DEFAULT_CONFIG,
  type AppleSourcesStatus,
  type ChatReply,
  type ChatTurn,
  type Config,
  type HealthReport,
  type RecurrenceSuggestion,
  type SpeechEngineInfo,
  type Task
} from '@shared/types'
import type { PermissionKind, PermissionState } from '@shared/permissions'
import {
  findConflicts,
  resolveShortcuts,
  SHORTCUT_NAMES,
  shortcutLabel,
  type ShortcutAction,
  type ShortcutStatus
} from '@shared/shortcuts'
import { sanitizeConfig } from '@shared/config'
import type { DataInventory, ErasableSource } from '@shared/privacy'
import type { NetworkSummary } from '@shared/network'
import { healthyReport, makeTask } from './fixtures'

type SyncStatus = { state: 'running' | 'idle' }

function channel<T>() {
  const listeners = new Set<(value: T) => void>()
  return {
    on: (handler: (value: T) => void) => {
      listeners.add(handler)
      return () => {
        listeners.delete(handler)
      }
    },
    emit: (value: T) => {
      for (const listener of listeners) listener(value)
    }
  }
}

export interface MockState {
  tasks: Task[]
  config: Config
  health: HealthReport
  rules: RecurrenceRule[]
  suggestions: RecurrenceSuggestion[]
  chatHistory: ChatTurn[]
  google: { connected: boolean; email: string | null; credentialsConfigured: boolean }
  learned: { title: string; deletes: number }[]
  memory: { role: 'student' | 'teacher' | 'both' | null; facts: { id: string; text: string; source: string }[] }
  shortcuts: ShortcutStatus[]
  permissions: PermissionState[]
  speech: SpeechEngineInfo
  appleSources: AppleSourcesStatus
  /** Set to make switching an Apple source on fail with this message. */
  appleSourceError: string | null
  /** What Apple's live speech returns on stop. */
  liveTranscript: string
  inventory: DataInventory
  network: NetworkSummary
  proposed: ActionPreview[]
  session: SessionState
  skips: SkipEntry[]
  courses: Course[]
  lastReversible: ActionPreview | null
}

/**
 * In-memory stand-in for the preload bridge, for component tests and the
 * gallery. Mutations behave like main: they return the new list and emit the
 * matching change event.
 */
export function createMockAmbient(initial: Partial<MockState> = {}) {
  const state: MockState = {
    tasks: [],
    config: { ...DEFAULT_CONFIG },
    health: healthyReport(),
    rules: [],
    suggestions: [],
    chatHistory: [],
    google: { connected: true, email: 'me@example.com', credentialsConfigured: true },
    learned: [],
    memory: { role: null, facts: [] },
    shortcuts: [
      { action: 'quickAdd', name: 'Quick add', accelerator: 'Control+Alt+Space', label: '⌃⌥Space', problem: null },
      { action: 'capture', name: 'Capture screen', accelerator: 'Control+Alt+S', label: '⌃⌥S', problem: null },
      { action: 'chat', name: 'Ask about your tasks', accelerator: 'Control+Alt+C', label: '⌃⌥C', problem: null },
      { action: 'settings', name: 'Open settings', accelerator: 'Control+Alt+,', label: '⌃⌥,', problem: null }
    ],
    permissions: [
      { kind: 'microphone', status: 'granted', help: null, canOpenSettings: true },
      { kind: 'screen', status: 'granted', help: null, canOpenSettings: true },
      { kind: 'accessibility', status: 'granted', help: null, canOpenSettings: true }
    ],
    speech: { engine: 'whisper', apple: null, installing: null },
    appleSources: {
      available: false,
      calendar: { enabled: false, access: 'unknown', lastRun: null, lastError: null, upcoming: 0 },
      reminders: { enabled: false, access: 'unknown', lastRun: null, lastError: null, list: null, linked: 0 }
    },
    appleSourceError: null,
    liveTranscript: '',
    inventory: {
      tasks: [
        { source: 'gmail', open: 4, finished: 12 },
        { source: 'manual', open: 3, finished: 9 },
        { source: 'acalendar', open: 1, finished: 6 }
      ],
      tombstones: 5,
      itemsRead: 140,
      examples: 38,
      decisions: 22,
      rules: 2,
      chatTurns: 14,
      aiCalls: 310,
      networkRequests: 2,
      oldest: '2026-10-01T09:00:00.000Z',
      dataFolder: '/mock/userData'
    },
    network: {
      destinations: [
        { destination: 'google', hosts: ['gmail.googleapis.com', 'www.googleapis.com'], requests: 2, failed: 0, lastAt: '2026-11-01T09:00:00.000Z' }
      ],
      recent: [
        { at: '2026-11-01T09:00:00.000Z', method: 'GET', host: 'gmail.googleapis.com', path: '/gmail/v1/users/me/messages', status: 200, ms: 180, via: 'main' },
        { at: '2026-11-01T08:59:00.000Z', method: 'GET', host: 'www.googleapis.com', path: '/calendar/v3/calendars/primary/events', status: 200, ms: 140, via: 'main' }
      ],
      localSinceLaunch: 48
    },
    proposed: [],
    session: { view: null, choose: null, open: [] },
    skips: [],
    courses: [],
    lastReversible: null,
    ...initial
  }
  const calls: { method: string; args: unknown[] }[] = []
  const record = (method: string, ...args: unknown[]) => {
    calls.push({ method, args })
  }

  const tasksChanged = channel<Task[]>()
  const configChanged = channel<Config>()
  const syncStatus = channel<SyncStatus>()
  const screenStatus = channel<SyncStatus>()
  const guidePointer = channel<GuidePointer | GuidePointer[] | null>()
  const overlayExpanded = channel<boolean>()
  const actionsChanged = channel<ActionPreview[]>()
  const sessionChanged = channel<SessionState>()
  let expandedNow = false
  const quickAddOpened = channel<void>()
  const quickAddShortcut = channel<void>()
  const quickAddHold = channel<'start' | 'end'>()
  const speechPartial = channel<{ text: string; final: boolean }>()
  const speechLevel = channel<number>()

  const visible = () => state.tasks.filter((task) => task.status !== 'deleted' && task.status !== 'archived')
  const setTasks = (next: Task[]) => {
    state.tasks = next
    tasksChanged.emit(visible())
    return visible()
  }
  const patchTask = (id: string, patch: Partial<Task>) =>
    setTasks(state.tasks.map((task) => (task.id === id ? { ...task, ...patch } : task)))

  const api = {
    setPanelHeight: (height: number) => record('setPanelHeight', height),
    setOverlayExpanded: async (expanded: boolean) => {
      record('setOverlayExpanded', expanded)
      expandedNow = expanded
      overlayExpanded.emit(expanded)
      if (!expanded && state.proposed.length > 0) {
        state.proposed = []
        actionsChanged.emit([])
      }
    },
    getOverlayExpanded: async () => expandedNow,
    onOverlayExpanded: overlayExpanded.on,
    moveOverlay: (x: number, y: number) => record('moveOverlay', x, y),
    endOverlayMove: async () => {
      record('endOverlayMove')
      return null
    },

    getTasks: async () => visible(),
    addTask: async (title: string) => setTasks([...state.tasks, makeTask({ title })]),
    completeTask: async (id: string) =>
      patchTask(id, { status: 'done', completedAt: new Date().toISOString() }),
    deleteTask: async (id: string) => patchTask(id, { status: 'deleted', snoozedUntil: null }),
    reopenTask: async (id: string) =>
      patchTask(id, { status: 'pending', completedAt: null, snoozedUntil: null }),
    acceptTask: async (id: string) => patchTask(id, { status: 'pending' }),
    updateTask: async (
      id: string,
      patch: { title?: string; deadline?: string | null; priority?: Task['priority'] }
    ) => patchTask(id, patch),
    snoozeTask: async (id: string, until: string) =>
      patchTask(id, { status: 'snoozed', snoozedUntil: until }),

    getConfig: async () => ({ ...state.config }),
    setConfig: async (patch: Partial<Config>) => {
      state.config = sanitizeConfig({ ...state.config, ...patch })
      if (patch.shortcuts) {
        const set = resolveShortcuts('mac', state.config.shortcuts)
        const conflicts = findConflicts(set, 'mac')
        state.shortcuts = (Object.keys(set) as ShortcutAction[]).map((action) => ({
          action,
          name: SHORTCUT_NAMES[action],
          accelerator: set[action],
          label: shortcutLabel(set[action], 'mac'),
          problem: conflicts[action] ?? null
        }))
      }
      configChanged.emit({ ...state.config })
      return { ...state.config }
    },
    onConfigChanged: configChanged.on,
    onTasksChanged: tasksChanged.on,
    onSyncStatus: syncStatus.on,
    onScreenStatus: screenStatus.on,
    onGuidePointer: guidePointer.on,

    accounts: {
      status: async () => ({
        google: state.google.connected,
        googleEmail: state.google.email,
        credentialsConfigured: state.google.credentialsConfigured,
        classroom: true
      }),
      connect: async () => record('accounts.connect'),
      disconnect: async () => record('accounts.disconnect')
    },

    syncNow: async () => {
      syncStatus.emit({ state: 'running' })
      syncStatus.emit({ state: 'idle' })
      return { scanned: 0, added: 0, errors: [] as string[] }
    },

    openChat: () => record('openChat'),
    closeChat: () => record('closeChat'),
    stopChat: () => record('stopChat'),
    chat: async (message: string, history: ChatTurn[]): Promise<ChatReply> => {
      record('chat', message, history)
      return { reply: `Mock reply to: ${message}`, actions: [], changed: false }
    },
    session: {
      get: async () => state.session,
      start: async (taskId: string) => {
        record('session.start', taskId)
        const task = state.tasks.find((item) => item.id === taskId)
        const view: SessionView = {
          workspace: {
            id: `ws-${taskId}`,
            title: task?.title ?? 'Session',
            kind: 'assignment',
            taskId,
            folder: null,
            status: 'open',
            summary: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          },
          items: [],
          steps: [],
          task: task ? { id: task.id, title: task.title, deadline: task.deadline } : null
        }
        state.session = { view, choose: null, open: [{ id: view.workspace.id, title: view.workspace.title }] }
        sessionChanged.emit(state.session)
        return view
      },
      resume: async (id: string) => {
        record('session.resume', id)
        const found = state.session.open.find((item) => item.id === id)
        const view: SessionView =
          state.session.view?.workspace.id === id
            ? state.session.view
            : {
                workspace: {
                  id,
                  title: found?.title ?? 'Session',
                  kind: 'assignment',
                  taskId: null,
                  folder: null,
                  status: 'open',
                  summary: [],
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString()
                },
                items: [],
                steps: [],
                task: null
              }
        state.session = { view, choose: null, open: state.session.open.length > 0 ? state.session.open : [{ id, title: view.workspace.title }] }
        sessionChanged.emit(state.session)
        return view
      },
      hide: async () => {
        record('session.hide')
        state.session = { ...state.session, view: null, choose: null }
        sessionChanged.emit(state.session)
        return state.session
      },
      addItem: async (workspaceId: string, text: string) => {
        record('session.addItem', workspaceId, text)
        if (state.session.view && state.session.view.workspace.id === workspaceId) {
          const item = {
            id: `item-${state.session.view.items.length + 1}`,
            workspaceId,
            kind: (text.startsWith('/') || text.startsWith('~') ? 'file' : 'note') as 'file' | 'note',
            sourceRef: text,
            title: text.slice(0, 80),
            snippet: text.slice(0, 280),
            body: text,
            addedBy: 'user' as const,
            removed: false,
            createdAt: new Date().toISOString()
          }
          state.session = {
            ...state.session,
            view: { ...state.session.view, items: [...state.session.view.items, item] }
          }
          sessionChanged.emit(state.session)
        }
        return state.session.view!
      },
      removeItem: async (itemId: string) => {
        record('session.removeItem', itemId)
        if (state.session.view) {
          state.session = {
            ...state.session,
            view: { ...state.session.view, items: state.session.view.items.filter((item) => item.id !== itemId) }
          }
          sessionChanged.emit(state.session)
        }
        return state.session
      },
      accept: async (workspaceId: string) => {
        record('session.accept', workspaceId)
        return state.session.view!
      },
      startKit: async (workspaceId: string) => {
        record('session.startKit', workspaceId)
        return state.session.view!
      },
      openBrief: async (workspaceId: string) => {
        record('session.openBrief', workspaceId)
        return state.session
      },
      compose: async (workspaceId: string) => {
        record('session.compose', workspaceId)
        return state.session
      },
      linkFolder: async (workspaceId: string) => {
        record('session.linkFolder', workspaceId)
        return state.session.view ?? state.session
      },
      onChanged: sessionChanged.on
    },
    actions: {
      proposed: async () => [...state.proposed],
      approve: async (id: string) => {
        record('actions.approve', id)
        const found = state.proposed.find((item) => item.id === id)
        state.proposed = state.proposed.filter((item) => item.id !== id)
        actionsChanged.emit([...state.proposed])
        return { result: found ? { said: found.preview, status: 'done' } : null, proposed: [...state.proposed] }
      },
      reject: async (id: string) => {
        record('actions.reject', id)
        state.proposed = state.proposed.filter((item) => item.id !== id)
        actionsChanged.emit([...state.proposed])
        return [...state.proposed]
      },
      cancelProposed: async () => {
        record('actions.cancelProposed')
        state.proposed = []
        actionsChanged.emit([])
        return []
      },
      undoLast: async () => {
        record('actions.undoLast')
        const preview = state.lastReversible
        state.lastReversible = null
        return { said: preview ? 'Undone.' : 'Nothing to undo.', preview }
      },
      lastReversible: async () => state.lastReversible,
      onChanged: actionsChanged.on
    },
    skips: async () => [...state.skips],
    briefing: async () => buildBriefing(state.tasks),
    courses: {
      list: async () => [...state.courses],
      add: async (title: string, folder?: string) => {
        record('courses.add', title, folder)
        return [...state.courses]
      },
      remove: async (id: string) => {
        record('courses.remove', id)
        state.courses = state.courses.filter((course) => course.id !== id)
        return [...state.courses]
      },
      reindex: async (id: string) => {
        record('courses.reindex', id)
        return { files: 0, chunks: 0, errors: [] }
      }
    },

    getChatHistory: async () => [...state.chatHistory],
    saveChatHistory: async (turns: ChatTurn[]) => {
      state.chatHistory = turns
      return turns
    },

    rules: {
      list: async () => [...state.rules],
      suggestions: async () => [...state.suggestions],
      acceptSuggestion: async (id: string) => {
        const accepted = state.suggestions.find((s) => s.id === id)
        state.suggestions = state.suggestions.filter((s) => s.id !== id)
        if (accepted) {
          state.rules = [
            ...state.rules,
            {
              id: `rule-${accepted.id}`,
              title: accepted.title,
              weekdays: accepted.weekdays,
              time: accepted.time,
              priority: 'medium',
              leadMinutes: 60,
              enabled: true,
              createdAt: new Date().toISOString(),
              source: 'suggested'
            }
          ]
        }
        return { suggestions: [...state.suggestions], rules: [...state.rules] }
      },
      dismissSuggestion: async (id: string) => {
        state.suggestions = state.suggestions.filter((s) => s.id !== id)
        return [...state.suggestions]
      },
      add: async (rule: Parameters<AmbientApi['rules']['add']>[0]) => {
        const created: RecurrenceRule = {
          ...rule,
          id: rule.id ?? `rule-${state.rules.length + 1}`,
          createdAt: rule.createdAt ?? new Date().toISOString()
        }
        state.rules = [...state.rules, created]
        return { rule: created, rules: [...state.rules] }
      },
      update: async (id: string, patch: Parameters<AmbientApi['rules']['update']>[1]) => {
        state.rules = state.rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule))
        return [...state.rules]
      },
      remove: async (id: string) => {
        state.rules = state.rules.filter((rule) => rule.id !== id)
        return [...state.rules]
      }
    },

    learned: {
      list: async () => [...state.learned],
      forget: async (title: string) => {
        state.learned = state.learned.filter((entry) => entry.title !== title)
        return [...state.learned]
      }
    },

    memory: {
      list: async () => ({ role: state.memory.role, facts: [...state.memory.facts] }),
      forget: async (id: string) => {
        state.memory.facts = state.memory.facts.filter((entry) => entry.id !== id)
        return { role: state.memory.role, facts: [...state.memory.facts] }
      },
      setRole: async (role: 'student' | 'teacher' | 'both' | null) => {
        state.memory.role = role
        return { role: state.memory.role, facts: [...state.memory.facts] }
      }
    },

    getHealth: async () => state.health,
    getSyncSummary: async () => ({
      lastRun: null as string | null,
      lastError: null as string | null,
      lastReport: null
    }),
    exportCorpus: async () => ({ path: '/mock/corpus.jsonl', messages: 0, prefilledTasks: 0, skipped: 0 }),
    exportBackup: async (passphrase: string) => {
      record('exportBackup', passphrase)
      return { canceled: true as const }
    },
    restoreBackup: async (passphrase: string) => {
      record('restoreBackup', passphrase)
      return { canceled: true as const }
    },
    openCrashLog: async () => {
      record('openCrashLog')
      return false
    },
    openLegal: async (doc: string) => {
      record('openLegal', doc)
    },
    onShowSection: (_handler: (section: string) => void) => () => {},
    privacy: {
      inventory: async () => state.inventory,
      forgetSource: async (source: ErasableSource) => {
        record('privacy.forgetSource', source)
        const removed = state.inventory.tasks.find((row) => row.source === source)
        state.inventory = { ...state.inventory, tasks: state.inventory.tasks.filter((row) => row.source !== source) }
        return { canceled: false, removed: removed ? removed.open + removed.finished : 0 }
      },
      forgetBefore: async (days: number) => {
        record('privacy.forgetBefore', days)
        return { canceled: false, removed: 7 }
      },
      clearChat: async () => {
        record('privacy.clearChat')
        state.inventory = { ...state.inventory, chatTurns: 0 }
        return { canceled: false, removed: 0 }
      },
      clearAiLog: async () => {
        record('privacy.clearAiLog')
        state.inventory = { ...state.inventory, aiCalls: 0 }
        return { canceled: false, removed: 0 }
      },
      eraseAll: async () => {
        record('privacy.eraseAll')
        return { canceled: false }
      },
      exportData: async () => {
        record('privacy.exportData')
        return { canceled: false as const, path: '/mock/ambientmind-export.json' }
      },
      network: async () => state.network,
      clearNetwork: async () => {
        record('privacy.clearNetwork')
        state.network = { ...state.network, destinations: [], recent: [] }
        return { canceled: false, removed: 0 }
      }
    },
    getAppInfo: async () => ({ version: '0.0.0-mock', userData: '/mock/userData' }),
    openUserData: async () => record('openUserData'),
    getShortcuts: async () => state.shortcuts,
    suspendShortcuts: (suspended: boolean) => record('suspendShortcuts', suspended),
    getPermissions: async () => state.permissions,
    openPermissionSettings: async (kind: PermissionKind) => {
      record('openPermissionSettings', kind)
    },
    requestPermission: async (kind: PermissionKind) => {
      record('requestPermission', kind)
      const granted: PermissionState = { kind, status: 'granted', help: null, canOpenSettings: true }
      state.permissions = state.permissions.map((p) => (p.kind === kind ? granted : p))
      return granted
    },
    getRagCount: async () => 0,
    openSettings: () => record('openSettings'),
    openOnboarding: () => record('openOnboarding'),
    finishOnboarding: () => {
      record('finishOnboarding')
      state.config = { ...state.config, onboarded: true }
      configChanged.emit({ ...state.config })
    },

    quickAdd: {
      open: () => record('quickAdd.open'),
      submit: (title: string, options?: { keepOpen?: boolean; spoken?: boolean }) => record('quickAdd.submit', title, options),
      setHeight: (height: number) => record('quickAdd.setHeight', height),
      cancel: () => record('quickAdd.cancel'),
      setRecording: (recording: boolean) => record('quickAdd.setRecording', recording),
      transcribe: async (_pcm: ArrayBuffer) => '',
      onOpened: (handler: () => void) => quickAddOpened.on(handler),
      onShortcutAgain: (handler: () => void) => quickAddShortcut.on(handler),
      onHold: quickAddHold.on,
      onListen: () => () => {}
    },
    wake: {
      heard: (text: string) => record('wake.heard', text),
      onListen: () => () => {}
    },
    notch: {
      setHeight: (height: number) => record('notch.setHeight', height),
      onState: () => () => {},
      dismiss: () => record('notch.dismiss')
    },
    appleSources: {
      status: async () => state.appleSources,
      set: async (source: 'calendar' | 'reminders', on: boolean) => {
        record('appleSources.set', source, on)
        if (on && state.appleSourceError) throw new Error(state.appleSourceError)
        const current = state.appleSources[source]
        state.appleSources = {
          ...state.appleSources,
          [source]: { ...current, enabled: on, access: on ? 'granted' : current.access, lastRun: on ? new Date().toISOString() : current.lastRun }
        }
        if (source === 'reminders' && on) state.appleSources.reminders.list = 'AmbientMind · iCloud'
        return state.appleSources
      }
    },
    speech: {
      engine: async () => state.speech,
      install: async () => {
        record('speech.install')
        state.speech = { engine: 'apple', apple: { available: true, installed: true, downloading: false, locale: 'en-US' }, installing: null }
        return state.speech
      },
      start: async () => record('speech.start'),
      stop: async () => {
        record('speech.stop')
        return state.liveTranscript
      },
      cancel: () => record('speech.cancel'),
      onPartial: speechPartial.on,
      onLevel: speechLevel.on
    }
  } satisfies AmbientApi

  return {
    api,
    state,
    calls,
    emit: {
      tasksChanged: (tasks: Task[]) => setTasks(tasks),
      configChanged: configChanged.emit,
      syncStatus: syncStatus.emit,
      screenStatus: screenStatus.emit,
      guidePointer: guidePointer.emit,
      overlayExpanded: overlayExpanded.emit,
      actionsChanged: (proposed: ActionPreview[]) => {
        state.proposed = proposed
        actionsChanged.emit(proposed)
      },
      sessionChanged: (session: SessionState) => {
        state.session = session
        sessionChanged.emit(session)
      },
      quickAddOpened: () => quickAddOpened.emit(),
      quickAddShortcut: () => quickAddShortcut.emit(),
      quickAddHold: quickAddHold.emit,
      speechPartial: speechPartial.emit,
      speechLevel: speechLevel.emit
    }
  }
}

export type MockAmbient = ReturnType<typeof createMockAmbient>

export function installMockAmbient(initial: Partial<MockState> = {}): MockAmbient {
  const mock = createMockAmbient(initial)
  window.ambient = mock.api
  return mock
}
