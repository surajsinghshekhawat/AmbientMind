import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/ipc'
import type { ActionPreview } from '@shared/actions'
import type { DailyBriefing } from '@shared/briefing'
import type { GuidePointer } from '@shared/axFrames'
import type { SessionState, SessionView } from '@shared/session'
import type { Course } from '@shared/fileIndex'
import type { SkipEntry } from '@shared/skipLog'
import type {
  AppleSourcesStatus,
  ChatReply,
  ChatTurn,
  Config,
  HealthReport,
  RecurrenceSuggestion,
  SpeechEngineInfo,
  SyncSummary,
  Task
} from '@shared/types'
import type { NewRecurrenceRule, RecurrenceRule } from '@shared/recurrence'
import type { PermissionKind, PermissionState } from '@shared/permissions'
import type { ShortcutStatus } from '@shared/shortcuts'
import type { DataInventory, ErasableSource } from '@shared/privacy'
import type { NetworkSummary } from '@shared/network'
import type { LegalDoc } from '@shared/legal'

type Confirmed = { canceled: boolean; removed: number }

const api = {
  setPanelHeight: (height: number) => ipcRenderer.send(IPC.SetPanelHeight, height),
  setOverlayExpanded: (expanded: boolean): Promise<void> =>
    ipcRenderer.invoke(IPC.SetOverlayExpanded, expanded),
  getOverlayExpanded: (): Promise<boolean> => ipcRenderer.invoke(IPC.GetOverlayExpanded),
  moveOverlay: (x: number, y: number) => ipcRenderer.send(IPC.MoveOverlay, x, y),
  endOverlayMove: (): Promise<{ x: number; y: number } | null> => ipcRenderer.invoke(IPC.EndOverlayMove),
  onOverlayExpanded: (handler: (expanded: boolean) => void): (() => void) => {
    const listener = (_event: unknown, expanded: boolean) => handler(expanded)
    ipcRenderer.on(IPC.OverlayExpandedChanged, listener)
    return () => {
      ipcRenderer.off(IPC.OverlayExpandedChanged, listener)
    }
  },

  getTasks: (): Promise<Task[]> => ipcRenderer.invoke(IPC.GetTasks),
  addTask: (title: string): Promise<Task[]> => ipcRenderer.invoke(IPC.AddTask, title),
  completeTask: (id: string): Promise<Task[]> => ipcRenderer.invoke(IPC.CompleteTask, id),
  deleteTask: (id: string): Promise<Task[]> => ipcRenderer.invoke(IPC.DeleteTask, id),
  updateTask: (
    id: string,
    patch: { title?: string; deadline?: string | null; priority?: Task['priority'] }
  ): Promise<Task[]> => ipcRenderer.invoke(IPC.UpdateTask, id, patch),
  /** `until` is ISO-8601; the task returns to pending on its own. */
  reopenTask: (id: string): Promise<Task[]> => ipcRenderer.invoke(IPC.ReopenTask, id),
  acceptTask: (id: string): Promise<Task[]> => ipcRenderer.invoke(IPC.AcceptTask, id),
  snoozeTask: (id: string, until: string): Promise<Task[]> =>
    ipcRenderer.invoke(IPC.SnoozeTask, id, until),

  getConfig: (): Promise<Config> => ipcRenderer.invoke(IPC.GetConfig),
  setConfig: (patch: Partial<Config>): Promise<Config> =>
    ipcRenderer.invoke(IPC.SetConfig, patch),
  onConfigChanged: (handler: (config: Config) => void): (() => void) => {
    const listener = (_event: unknown, config: Config) => handler(config)
    ipcRenderer.on(IPC.ConfigChanged, listener)
    return () => {
      ipcRenderer.off(IPC.ConfigChanged, listener)
    }
  },

  onTasksChanged: (handler: (tasks: Task[]) => void): (() => void) => {
    const listener = (_event: unknown, tasks: Task[]) => handler(tasks)
    ipcRenderer.on(IPC.TasksChanged, listener)
    return () => {
      ipcRenderer.off(IPC.TasksChanged, listener)
    }
  },

  onSyncStatus: (handler: (status: { state: 'running' | 'idle' }) => void): (() => void) => {
    const listener = (_event: unknown, status: { state: 'running' | 'idle' }) => handler(status)
    ipcRenderer.on(IPC.SyncStatus, listener)
    return () => {
      ipcRenderer.off(IPC.SyncStatus, listener)
    }
  },

  onScreenStatus: (handler: (status: { state: 'running' | 'idle' }) => void): (() => void) => {
    const listener = (_event: unknown, status: { state: 'running' | 'idle' }) => handler(status)
    ipcRenderer.on(IPC.ScreenStatus, listener)
    return () => {
      ipcRenderer.off(IPC.ScreenStatus, listener)
    }
  },

  onGuidePointer: (handler: (target: GuidePointer | GuidePointer[] | null) => void): (() => void) => {
    const listener = (_event: unknown, target: GuidePointer | GuidePointer[] | null) => handler(target)
    ipcRenderer.on(IPC.GuidePointer, listener)
    return () => {
      ipcRenderer.off(IPC.GuidePointer, listener)
    }
  },

  accounts: {
    status: (): Promise<{
      google: boolean
      googleEmail: string | null
      credentialsConfigured: boolean
      classroom: boolean
    }> => ipcRenderer.invoke(IPC.GetAccountStatus),
    connect: () => ipcRenderer.invoke(IPC.ConnectGoogle),
    disconnect: () => ipcRenderer.invoke(IPC.DisconnectGoogle)
  },

  syncNow: (): Promise<{
    scanned: number
    added: number
    errors: string[]
  }> => ipcRenderer.invoke(IPC.RunSyncNow),

  openChat: () => ipcRenderer.send(IPC.OpenChat),
  closeChat: () => ipcRenderer.send(IPC.CloseChat),
  stopChat: () => ipcRenderer.send(IPC.ChatStop),
  chat: (message: string, history: ChatTurn[]): Promise<ChatReply> =>
    ipcRenderer.invoke(IPC.ChatSend, message, history),

  session: {
    get: (): Promise<SessionState> => ipcRenderer.invoke(IPC.SessionGet),
    start: (taskId: string): Promise<SessionView> => ipcRenderer.invoke(IPC.SessionStart, taskId),
    resume: (id: string): Promise<SessionView> => ipcRenderer.invoke(IPC.SessionResume, id),
    hide: (): Promise<SessionState> => ipcRenderer.invoke(IPC.SessionHide),
    addItem: (workspaceId: string, text: string): Promise<SessionView> =>
      ipcRenderer.invoke(IPC.SessionAddItem, workspaceId, text),
    removeItem: (itemId: string): Promise<SessionState> => ipcRenderer.invoke(IPC.SessionRemoveItem, itemId),
    accept: (workspaceId: string): Promise<SessionView> => ipcRenderer.invoke(IPC.SessionAccept, workspaceId),
    startKit: (workspaceId: string): Promise<SessionView> => ipcRenderer.invoke(IPC.SessionStartKit, workspaceId),
    openBrief: (workspaceId: string): Promise<SessionState> => ipcRenderer.invoke(IPC.SessionOpenBrief, workspaceId),
    compose: (workspaceId: string): Promise<SessionState> => ipcRenderer.invoke(IPC.SessionCompose, workspaceId),
    linkFolder: (workspaceId: string): Promise<SessionView | SessionState> =>
      ipcRenderer.invoke(IPC.SessionSetFolder, workspaceId),
    onChanged: (handler: (state: SessionState) => void): (() => void) => {
      const listener = (_event: unknown, state: SessionState) => handler(state)
      ipcRenderer.on(IPC.SessionChanged, listener)
      return () => {
        ipcRenderer.off(IPC.SessionChanged, listener)
      }
    }
  },

  actions: {
    proposed: (): Promise<ActionPreview[]> => ipcRenderer.invoke(IPC.GetProposedActions),
    approve: (id: string): Promise<{ result: { said: string; status: string } | null; proposed: ActionPreview[] }> =>
      ipcRenderer.invoke(IPC.ApproveAction, id),
    reject: (id: string): Promise<ActionPreview[]> => ipcRenderer.invoke(IPC.RejectAction, id),
    cancelProposed: (): Promise<ActionPreview[]> => ipcRenderer.invoke(IPC.CancelProposedActions),
    undoLast: (): Promise<{ said: string; preview: ActionPreview | null }> => ipcRenderer.invoke(IPC.UndoLastAction),
    lastReversible: (): Promise<ActionPreview | null> => ipcRenderer.invoke(IPC.GetLastReversible),
    onChanged: (handler: (proposed: ActionPreview[]) => void): (() => void) => {
      const listener = (_event: unknown, proposed: ActionPreview[]) => handler(proposed)
      ipcRenderer.on(IPC.ActionsChanged, listener)
      return () => {
        ipcRenderer.off(IPC.ActionsChanged, listener)
      }
    }
  },
  skips: (): Promise<SkipEntry[]> => ipcRenderer.invoke(IPC.GetSkipLog),
  briefing: (): Promise<DailyBriefing> => ipcRenderer.invoke(IPC.GetBriefing),
  courses: {
    list: (): Promise<Course[]> => ipcRenderer.invoke(IPC.GetCourses),
    add: (title: string, folder?: string): Promise<Course[]> => ipcRenderer.invoke(IPC.AddCourse, title, folder),
    remove: (id: string): Promise<Course[]> => ipcRenderer.invoke(IPC.RemoveCourse, id),
    reindex: (id: string): Promise<{ files: number; chunks: number; errors: string[] }> =>
      ipcRenderer.invoke(IPC.ReindexCourse, id)
  },
  getChatHistory: (): Promise<ChatTurn[]> => ipcRenderer.invoke(IPC.GetChatHistory),
  saveChatHistory: (turns: ChatTurn[]): Promise<ChatTurn[]> =>
    ipcRenderer.invoke(IPC.SaveChatHistory, turns),

  rules: {
    list: (): Promise<RecurrenceRule[]> => ipcRenderer.invoke(IPC.GetRules),
    suggestions: (): Promise<RecurrenceSuggestion[]> => ipcRenderer.invoke(IPC.GetSuggestions),
    acceptSuggestion: (
      id: string
    ): Promise<{ suggestions: RecurrenceSuggestion[]; rules: RecurrenceRule[] }> =>
      ipcRenderer.invoke(IPC.AcceptSuggestion, id),
    dismissSuggestion: (id: string): Promise<RecurrenceSuggestion[]> =>
      ipcRenderer.invoke(IPC.DismissSuggestion, id),
    add: (
      rule: NewRecurrenceRule
    ): Promise<{ rule: RecurrenceRule; rules: RecurrenceRule[] }> =>
      ipcRenderer.invoke(IPC.AddRule, rule),
    update: (
      id: string,
      patch: Partial<Pick<RecurrenceRule, 'title' | 'weekdays' | 'time' | 'priority' | 'enabled'>>
    ): Promise<RecurrenceRule[]> => ipcRenderer.invoke(IPC.UpdateRule, id, patch),
    remove: (id: string): Promise<RecurrenceRule[]> => ipcRenderer.invoke(IPC.DeleteRule, id)
  },

  learned: {
    list: (): Promise<{ title: string; deletes: number }[]> =>
      ipcRenderer.invoke(IPC.GetLearned),
    forget: (title: string): Promise<{ title: string; deletes: number }[]> =>
      ipcRenderer.invoke(IPC.ForgetLearned, title)
  },

  memory: {
    list: (): Promise<{ role: 'student' | 'teacher' | 'both' | null; facts: { id: string; text: string; source: string }[] }> =>
      ipcRenderer.invoke(IPC.GetMemory),
    forget: (id: string): Promise<{ role: 'student' | 'teacher' | 'both' | null; facts: { id: string; text: string; source: string }[] }> =>
      ipcRenderer.invoke(IPC.ForgetMemory, id),
    setRole: (role: 'student' | 'teacher' | 'both' | null): Promise<{ role: 'student' | 'teacher' | 'both' | null; facts: { id: string; text: string; source: string }[] }> =>
      ipcRenderer.invoke(IPC.SetMemoryRole, role)
  },

  getHealth: (): Promise<HealthReport> => ipcRenderer.invoke(IPC.GetHealth),
  getSyncSummary: (): Promise<SyncSummary> => ipcRenderer.invoke(IPC.GetSyncSummary),

  exportCorpus: (): Promise<{
    path: string
    messages: number
    prefilledTasks: number
    skipped: number
  }> => ipcRenderer.invoke(IPC.ExportCorpus),

  exportBackup: (
    passphrase: string
  ): Promise<{ canceled: true } | { canceled: false; path: string }> =>
    ipcRenderer.invoke(IPC.ExportBackup, passphrase),

  /** Relaunches the app on success, so a resolved promise means it was cancelled. */
  restoreBackup: (passphrase: string): Promise<{ canceled: true }> => ipcRenderer.invoke(IPC.RestoreBackup, passphrase),
  /** False when nothing has crashed yet. */
  openCrashLog: (): Promise<boolean> => ipcRenderer.invoke(IPC.OpenCrashLog),
  openLegal: (doc: LegalDoc): Promise<void> => ipcRenderer.invoke(IPC.OpenLegal, doc),
  onShowSection: (handler: (section: string) => void): (() => void) => {
    const listener = (_event: unknown, section: string) => handler(section)
    ipcRenderer.on(IPC.SettingsShowSection, listener)
    return () => {
      ipcRenderer.off(IPC.SettingsShowSection, listener)
    }
  },

  privacy: {
    inventory: (): Promise<DataInventory> => ipcRenderer.invoke(IPC.DataInventory),
    /** Each asks for confirmation in a native dialog first. */
    forgetSource: (source: ErasableSource): Promise<Confirmed> => ipcRenderer.invoke(IPC.ForgetSource, source),
    forgetBefore: (days: number): Promise<Confirmed> => ipcRenderer.invoke(IPC.ForgetBefore, days),
    clearChat: (): Promise<Confirmed> => ipcRenderer.invoke(IPC.ClearChatHistory),
    clearAiLog: (): Promise<Confirmed> => ipcRenderer.invoke(IPC.ClearAiLog),
    eraseAll: (): Promise<{ canceled: boolean }> => ipcRenderer.invoke(IPC.EraseAllData),
    exportData: (): Promise<{ canceled: true } | { canceled: false; path: string }> => ipcRenderer.invoke(IPC.ExportData),
    network: (): Promise<NetworkSummary> => ipcRenderer.invoke(IPC.NetworkLog),
    clearNetwork: (): Promise<Confirmed> => ipcRenderer.invoke(IPC.ClearNetworkLog)
  },

  getAppInfo: (): Promise<{ version: string; userData: string }> =>
    ipcRenderer.invoke(IPC.GetAppInfo),

  openUserData: () => ipcRenderer.invoke(IPC.OpenUserData),
  getShortcuts: (): Promise<ShortcutStatus[]> => ipcRenderer.invoke(IPC.GetShortcuts),
  suspendShortcuts: (suspended: boolean) => ipcRenderer.send(IPC.SuspendShortcuts, suspended),
  getPermissions: (): Promise<PermissionState[]> => ipcRenderer.invoke(IPC.GetPermissions),
  openPermissionSettings: (kind: PermissionKind): Promise<void> =>
    ipcRenderer.invoke(IPC.OpenPermissionSettings, kind),
  requestPermission: (kind: PermissionKind): Promise<PermissionState> =>
    ipcRenderer.invoke(IPC.RequestPermission, kind),
  getRagCount: (): Promise<number> => ipcRenderer.invoke(IPC.GetRagCount),
  openSettings: () => ipcRenderer.send(IPC.OpenSettings),
  openOnboarding: () => ipcRenderer.send(IPC.OpenOnboarding),
  finishOnboarding: () => ipcRenderer.send(IPC.FinishOnboarding),

  quickAdd: {
    open: () => ipcRenderer.send(IPC.OpenQuickAdd),
    submit: (title: string, options?: { keepOpen?: boolean; spoken?: boolean }) =>
      ipcRenderer.send(IPC.QuickAddSubmit, title, options),
    setHeight: (height: number) => ipcRenderer.send(IPC.QuickAddHeight, height),
    cancel: () => ipcRenderer.send(IPC.QuickAddCancel),
    setRecording: (recording: boolean) =>
      ipcRenderer.send(IPC.QuickAddRecording, recording),
    /** Mono float32 PCM at 16 kHz. Returns the transcript, or "" if silent. */
    transcribe: (pcm: ArrayBuffer): Promise<string> =>
      ipcRenderer.invoke(IPC.TranscribeAudio, pcm),
    onOpened: (handler: () => void): (() => void) => {
      const listener = () => handler()
      ipcRenderer.on(IPC.QuickAddOpened, listener)
      return () => {
        ipcRenderer.off(IPC.QuickAddOpened, listener)
      }
    },
    onShortcutAgain: (handler: () => void): (() => void) => {
      const listener = () => handler()
      ipcRenderer.on(IPC.QuickAddShortcutAgain, listener)
      return () => {
        ipcRenderer.off(IPC.QuickAddShortcutAgain, listener)
      }
    },
    /** The shortcut is held down ('start') or let go after a hold ('end'). */
    onHold: (handler: (phase: 'start' | 'end') => void): (() => void) => {
      const listener = (_event: unknown, phase: 'start' | 'end') => handler(phase)
      ipcRenderer.on(IPC.QuickAddHold, listener)
      return () => {
        ipcRenderer.off(IPC.QuickAddHold, listener)
      }
    },
    onListen: (handler: () => void): (() => void) => {
      const listener = () => handler()
      ipcRenderer.on(IPC.QuickAddListen, listener)
      return () => {
        ipcRenderer.off(IPC.QuickAddListen, listener)
      }
    }
  },

  wake: {
    heard: (text: string) => ipcRenderer.send(IPC.WakeHeard, text),
    onListen: (handler: (on: boolean) => void): (() => void) => {
      const listener = (_event: unknown, on: boolean) => handler(on)
      ipcRenderer.on(IPC.WakeListen, listener)
      return () => {
        ipcRenderer.off(IPC.WakeListen, listener)
      }
    }
  },

  notch: {
    setHeight: (height: number) => ipcRenderer.send(IPC.NotchHeight, height),
    onState: (handler: (state: import('@shared/notch').NotchState) => void): (() => void) => {
      const listener = (_event: unknown, state: import('@shared/notch').NotchState) => handler(state)
      ipcRenderer.on(IPC.NotchState, listener)
      return () => {
        ipcRenderer.off(IPC.NotchState, listener)
      }
    },
    dismiss: () => ipcRenderer.send(IPC.NotchDismiss)
  },

  appleSources: {
    status: (): Promise<AppleSourcesStatus> => ipcRenderer.invoke(IPC.AppleSources),
    /** Turning one on asks macOS for access first, and rejects with why if it is refused. */
    set: (source: 'calendar' | 'reminders', on: boolean): Promise<AppleSourcesStatus> =>
      ipcRenderer.invoke(IPC.SetAppleSource, source, on)
  },

  speech: {
    engine: (): Promise<SpeechEngineInfo> => ipcRenderer.invoke(IPC.SpeechEngine),
    /** Downloads Apple's speech model; macOS stores it with its other language assets. */
    install: (): Promise<SpeechEngineInfo> => ipcRenderer.invoke(IPC.SpeechInstall),
    start: (): Promise<void> => ipcRenderer.invoke(IPC.SpeechStart),
    stop: (): Promise<string> => ipcRenderer.invoke(IPC.SpeechStop),
    cancel: () => ipcRenderer.send(IPC.SpeechCancel),
    onPartial: (handler: (partial: { text: string; final: boolean }) => void): (() => void) => {
      const listener = (_event: unknown, partial: { text: string; final: boolean }) => handler(partial)
      ipcRenderer.on(IPC.SpeechPartial, listener)
      return () => {
        ipcRenderer.off(IPC.SpeechPartial, listener)
      }
    },
    onLevel: (handler: (rms: number) => void): (() => void) => {
      const listener = (_event: unknown, rms: number) => handler(rms)
      ipcRenderer.on(IPC.SpeechLevel, listener)
      return () => {
        ipcRenderer.off(IPC.SpeechLevel, listener)
      }
    }
  }
}

contextBridge.exposeInMainWorld('ambient', api)

export type AmbientApi = typeof api
