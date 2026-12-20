-- Start kit: create files in the session folder (never overwrite) and open a
-- Gmail compose URL. SQLite cannot widen a CHECK, so action_log is rebuilt.
CREATE TABLE action_log_new (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL
             CHECK (kind IN (
               'task_add', 'task_update', 'task_done', 'task_reopen',
               'task_delete', 'task_snooze', 'task_repeat',
               'open_path', 'open_url', 'calendar_block',
               'create_file', 'compose_email'
             )),
  risk_tier  TEXT NOT NULL CHECK (risk_tier IN ('auto', 'ask', 'never')),
  payload    TEXT NOT NULL DEFAULT '{}',
  reason     TEXT NOT NULL DEFAULT '',
  status     TEXT NOT NULL CHECK (status IN ('proposed', 'approved', 'done', 'undone', 'refused')),
  undo       TEXT,
  created_at TEXT NOT NULL
);

INSERT INTO action_log_new SELECT * FROM action_log;
DROP TABLE action_log;
ALTER TABLE action_log_new RENAME TO action_log;
CREATE INDEX idx_action_log_status ON action_log (status, created_at);
