-- Local personalization: role, facts, apps, workflows. Never leaves the machine.
CREATE TABLE memory_profile (
  id           INTEGER PRIMARY KEY CHECK (id = 1),
  role         TEXT CHECK (role IN ('student', 'teacher', 'both')),
  display_name TEXT NOT NULL DEFAULT '',
  updated_at   TEXT NOT NULL
);

INSERT INTO memory_profile (id, role, display_name, updated_at)
VALUES (1, NULL, '', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

CREATE TABLE memory_facts (
  id         TEXT PRIMARY KEY,
  text       TEXT NOT NULL,
  source     TEXT NOT NULL DEFAULT 'user'
             CHECK (source IN ('user', 'inferred', 'classroom')),
  created_at TEXT NOT NULL,
  last_used_at TEXT
);

CREATE INDEX idx_memory_facts_created ON memory_facts (created_at);

CREATE TABLE memory_apps (
  name         TEXT PRIMARY KEY,
  uses         INTEGER NOT NULL DEFAULT 1,
  last_used_at TEXT NOT NULL
);

CREATE TABLE memory_workflows (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  steps      TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

-- Drive kinds join the typed action log. SQLite cannot widen a CHECK.
CREATE TABLE action_log_new (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL
             CHECK (kind IN (
               'task_add', 'task_update', 'task_done', 'task_reopen',
               'task_delete', 'task_snooze', 'task_repeat',
               'open_path', 'open_url', 'calendar_block',
               'create_file', 'compose_email',
               'ui_press', 'ui_type', 'ui_scroll', 'open_app'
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
