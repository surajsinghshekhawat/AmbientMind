-- Typed Do-layer log. Risk is decided in code, never by the model.
-- Unknown kinds are refused: click / send / pay / delete-files are not in the list.
CREATE TABLE action_log (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL
             CHECK (kind IN (
               'task_add', 'task_update', 'task_done', 'task_reopen',
               'task_delete', 'task_snooze', 'task_repeat',
               'open_path', 'open_url'
             )),
  risk_tier  TEXT NOT NULL CHECK (risk_tier IN ('auto', 'ask', 'never')),
  payload    TEXT NOT NULL DEFAULT '{}',
  reason     TEXT NOT NULL DEFAULT '',
  status     TEXT NOT NULL CHECK (status IN ('proposed', 'approved', 'done', 'undone', 'refused')),
  undo       TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_action_log_status ON action_log (status, created_at);
