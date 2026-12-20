-- Work sessions (Help): one assignment or project, a sourced pack, a quoted
-- summary, and a plan that does not write until Accept.
CREATE TABLE workspaces (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  kind         TEXT NOT NULL DEFAULT 'assignment'
               CHECK (kind IN ('assignment', 'project', 'exam', 'application', 'client', 'other')),
  task_id      TEXT,
  folder       TEXT,
  status       TEXT NOT NULL DEFAULT 'open'
               CHECK (status IN ('open', 'closed')),
  summary      TEXT NOT NULL DEFAULT '[]',
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

CREATE INDEX idx_workspaces_status ON workspaces (status, updated_at);
CREATE INDEX idx_workspaces_task ON workspaces (task_id);

CREATE TABLE workspace_items (
  id           TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  kind         TEXT NOT NULL
               CHECK (kind IN ('task', 'email', 'event', 'file', 'note')),
  source_ref   TEXT,
  title        TEXT NOT NULL,
  snippet      TEXT NOT NULL DEFAULT '',
  body         TEXT NOT NULL DEFAULT '',
  added_by     TEXT NOT NULL CHECK (added_by IN ('auto', 'user')),
  removed      INTEGER NOT NULL DEFAULT 0 CHECK (removed IN (0, 1)),
  created_at   TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE INDEX idx_workspace_items_ws ON workspace_items (workspace_id, removed);

CREATE TABLE plan_steps (
  id                TEXT PRIMARY KEY,
  workspace_id      TEXT NOT NULL,
  title             TEXT NOT NULL,
  estimate_min      INTEGER NOT NULL DEFAULT 30,
  depends_on        TEXT NOT NULL DEFAULT '[]',
  due               TEXT,
  status            TEXT NOT NULL DEFAULT 'proposed'
                    CHECK (status IN ('proposed', 'accepted', 'done')),
  task_id           TEXT,
  calendar_event_id TEXT,
  block_start       TEXT,
  block_end         TEXT,
  sort_order        INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE INDEX idx_plan_steps_ws ON plan_steps (workspace_id, sort_order);

ALTER TABLE tasks ADD COLUMN workspace_id TEXT;

-- calendar_block is an Ask-tier action; SQLite cannot widen a CHECK in place.
CREATE TABLE action_log_new (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL
             CHECK (kind IN (
               'task_add', 'task_update', 'task_done', 'task_reopen',
               'task_delete', 'task_snooze', 'task_repeat',
               'open_path', 'open_url', 'calendar_block'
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
