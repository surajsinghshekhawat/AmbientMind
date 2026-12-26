export const IPC = {
  GetTasks: 'tasks:get',
  AddTask: 'tasks:add',
  CompleteTask: 'tasks:complete',
  DeleteTask: 'tasks:delete',
  UpdateTask: 'tasks:update',
  SnoozeTask: 'tasks:snooze',
  /** Undo for complete, snooze and delete. */
  ReopenTask: 'tasks:reopen',
  /** A suggested task becomes a real one. */
  AcceptTask: 'tasks:accept',
  /** Main -> renderer, pushed whenever the task store changes. */
  TasksChanged: 'tasks:changed',

  /** Renderer -> main, resizes the window between orb and panel. */
  SetOverlayExpanded: 'overlay:set-expanded',
  /** Main -> renderer, after the overlay is collapsed or expanded. */
  OverlayExpandedChanged: 'overlay:expanded-changed',
  GetOverlayExpanded: 'overlay:get-expanded',
  /** Renderer -> main: the panel's content height, so the window fits it. */
  SetPanelHeight: 'overlay:set-panel-height',
  /** Renderer -> main: live-drag the overlay to these screen coordinates. */
  MoveOverlay: 'overlay:move',
  /** Renderer -> main: persist the overlay position after a drag. */
  EndOverlayMove: 'overlay:end-move',

  GetConfig: 'config:get',
  SetConfig: 'config:set',
  /** Main -> renderer, after a settings change. */
  ConfigChanged: 'config:changed',

  ConnectGoogle: 'accounts:connect-google',
  DisconnectGoogle: 'accounts:disconnect-google',
  GetAccountStatus: 'accounts:status',
  RunSyncNow: 'sync:run-now',
  /** Main -> renderer, so the overlay can show a quiet sync indicator. */
  SyncStatus: 'sync:status',
  /** Main -> renderer. Separate from sync so neither can end the other's indicator. */
  ScreenStatus: 'screen:status',
  /** Main -> pointer renderer: highlight this control, or null to hide. */
  GuidePointer: 'guide:pointer',

  /** Patterns the app noticed; shown for confirmation, never auto-applied. */
  GetSuggestions: 'rules:suggestions',
  AcceptSuggestion: 'rules:suggestion-accept',
  DismissSuggestion: 'rules:suggestion-dismiss',

  ChatSend: 'chat:send',
  ChatStop: 'chat:stop',
  /** Renderer -> main: the chat card's close button and Esc. */
  CloseChat: 'chat:close',
  OpenChat: 'chat:open',

  SessionGet: 'session:get',
  SessionList: 'session:list',
  SessionStart: 'session:start',
  SessionResume: 'session:resume',
  SessionHide: 'session:hide',
  SessionAddItem: 'session:add-item',
  SessionRemoveItem: 'session:remove-item',
  SessionAccept: 'session:accept',
  SessionStartKit: 'session:start-kit',
  SessionOpenBrief: 'session:open-brief',
  SessionCompose: 'session:compose',
  SessionSetFolder: 'session:set-folder',
  SessionChanged: 'session:changed',

  GetProposedActions: 'actions:get-proposed',
  ApproveAction: 'actions:approve',
  RejectAction: 'actions:reject',
  CancelProposedActions: 'actions:cancel-proposed',
  UndoLastAction: 'actions:undo-last',
  GetLastReversible: 'actions:last-reversible',
  /** Main -> renderer whenever proposed actions change. */
  ActionsChanged: 'actions:changed',

  GetSkipLog: 'skips:list',
  GetBriefing: 'briefing:get',

  GetCourses: 'courses:list',
  AddCourse: 'courses:add',
  RemoveCourse: 'courses:remove',
  ReindexCourse: 'courses:reindex',

  GetRules: 'rules:get',
  AddRule: 'rules:add',
  UpdateRule: 'rules:update',
  DeleteRule: 'rules:delete',

  /** Is Ollama up, are the models pulled, is Google connected. */
  GetHealth: 'health:get',
  /** Last sync outcome, so the UI is not the only place it ever appeared. */
  GetSyncSummary: 'sync:summary',

  /** Writes recent mail to JSONL, pre-labelled, for accuracy measurement. */
  GetLearned: 'learned:get',
  ForgetLearned: 'learned:forget',
  GetMemory: 'memory:get',
  ForgetMemory: 'memory:forget',
  SetMemoryRole: 'memory:role',
  ExportCorpus: 'eval:export-corpus',

  /** Each global shortcut, its label, and whether it could be registered. */
  GetShortcuts: 'shortcuts:get',
  /** Microphone and screen recording status, with what to do when refused. */
  GetPermissions: 'permissions:get',
  OpenPermissionSettings: 'permissions:open-settings',
  RequestPermission: 'permissions:request',

  OpenUserData: 'settings:open-user-data',
  GetRagCount: 'settings:rag-count',
  OpenSettings: 'settings:open',
  OpenOnboarding: 'onboarding:open',
  FinishOnboarding: 'onboarding:finish',
  GetAppInfo: 'app:info',
  ExportBackup: 'settings:export-backup',
  /** Decrypts a backup, swaps it in for the database, and relaunches. */
  RestoreBackup: 'settings:restore-backup',
  OpenCrashLog: 'settings:open-crash-log',
  OpenLegal: 'settings:open-legal',
  /** Main -> settings renderer: jump to a section. */
  SettingsShowSection: 'settings:show-section',
  /** What's stored, by source; and the ways to forget it. */
  DataInventory: 'privacy:inventory',
  ForgetSource: 'privacy:forget-source',
  ForgetBefore: 'privacy:forget-before',
  ClearChatHistory: 'privacy:clear-chat',
  ClearAiLog: 'privacy:clear-ai-log',
  EraseAllData: 'privacy:erase-all',
  ExportData: 'privacy:export',
  /** Every request that left the Mac, summarised by destination. */
  NetworkLog: 'privacy:network',
  ClearNetworkLog: 'privacy:clear-network',
  SuspendShortcuts: 'settings:suspend-shortcuts',
  GetChatHistory: 'chat:history-get',
  SaveChatHistory: 'chat:history-save',

  OpenQuickAdd: 'quickadd:open',
  QuickAddSubmit: 'quickadd:submit',
  QuickAddCancel: 'quickadd:cancel',
  /** Main -> quick-add renderer, so it can reset and focus its input. */
  QuickAddOpened: 'quickadd:opened',
  /** Renderer -> main: keep the window open while the mic is live. */
  QuickAddRecording: 'quickadd:recording',
  /** Main -> quick-add renderer: the capture shortcut was pressed while open. */
  QuickAddShortcutAgain: 'quickadd:shortcut-again',
  /** Renderer -> main: the composer's height, so the window fits it. */
  QuickAddHeight: 'quickadd:height',
  /** Main -> quick-add renderer: the shortcut is held ('start') or let go ('end'). */
  QuickAddHold: 'quickadd:hold',
  QuickAddListen: 'quickadd:listen',
  WakeListen: 'wake:listen',
  WakeHeard: 'wake:heard',
  NotchState: 'notch:state',
  NotchHeight: 'notch:height',
  NotchDismiss: 'notch:dismiss',
  /** Renderer -> main: float32 PCM @ 16 kHz ArrayBuffer in, transcript out. */
  TranscribeAudio: 'speech:transcribe',
  /** Which voice engine is in use, and the state of Apple's speech model. */
  SpeechEngine: 'speech:engine',
  SpeechInstall: 'speech:install',
  /** Live dictation through the helper: start, stop (returns the text), cancel. */
  SpeechStart: 'speech:start',
  SpeechStop: 'speech:stop',
  SpeechCancel: 'speech:cancel',
  /** Main -> quick-add renderer while listening: the words so far, and the input level. */
  AppleSources: 'sources:apple',
  SetAppleSource: 'sources:apple-set',
  SpeechPartial: 'speech:partial',
  SpeechLevel: 'speech:level'
} as const
