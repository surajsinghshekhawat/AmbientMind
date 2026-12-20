-- Google Classroom as a task source. SQLite cannot widen a CHECK, so tasks
-- and processed_messages are rebuilt. Same columns as after 018, plus classroom.
CREATE TABLE tasks_new (
  id             TEXT PRIMARY KEY,
  title          TEXT NOT NULL,
  deadline       TEXT,
  priority       TEXT NOT NULL DEFAULT 'medium'
                 CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  source         TEXT NOT NULL
                 CHECK (source IN (
                   'gmail', 'gcalendar', 'acalendar', 'reminders', 'outlook', 'teams',
                   'voice', 'screen', 'chat', 'manual', 'rule', 'classroom'
                 )),
  source_id      TEXT,
  people         TEXT NOT NULL DEFAULT '[]',
  raw_context    TEXT,
  confidence     REAL NOT NULL DEFAULT 1.0
                 CHECK (confidence >= 0.0 AND confidence <= 1.0),
  status         TEXT NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'done', 'archived', 'snoozed', 'deleted', 'suggested')),
  created_at     TEXT NOT NULL,
  completed_at   TEXT,
  snoozed_until  TEXT,
  deleted_at     TEXT,
  user_edited_at TEXT,
  source_url     TEXT,
  evidence       TEXT,
  updated_at     TEXT,
  reminded_at    TEXT,
  remind_at      TEXT,
  authority      TEXT NOT NULL DEFAULT 'trusted',
  authority_reasons TEXT NOT NULL DEFAULT '[]',
  workspace_id   TEXT
);

INSERT INTO tasks_new
  (id, title, deadline, priority, source, source_id, people, raw_context, confidence,
   status, created_at, completed_at, snoozed_until, deleted_at, user_edited_at,
   source_url, evidence, updated_at, reminded_at, remind_at, authority, authority_reasons,
   workspace_id)
  SELECT id, title, deadline, priority, source, source_id, people, raw_context, confidence,
         status, created_at, completed_at, snoozed_until, deleted_at, user_edited_at,
         source_url, evidence, updated_at, reminded_at, remind_at, authority, authority_reasons,
         workspace_id
  FROM tasks;

DROP TABLE tasks;
ALTER TABLE tasks_new RENAME TO tasks;

CREATE UNIQUE INDEX idx_tasks_source
  ON tasks (source, source_id)
  WHERE source_id IS NOT NULL;

CREATE INDEX idx_tasks_status_deadline ON tasks (status, deadline);

CREATE INDEX idx_tasks_snoozed_until ON tasks (snoozed_until)
  WHERE snoozed_until IS NOT NULL;

CREATE INDEX idx_tasks_deleted_at ON tasks (deleted_at)
  WHERE deleted_at IS NOT NULL;

CREATE TRIGGER tasks_touch_insert AFTER INSERT ON tasks
  WHEN NEW.updated_at IS NULL
BEGIN
  UPDATE tasks SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

CREATE TRIGGER tasks_touch AFTER UPDATE OF title, deadline, priority, status ON tasks
BEGIN
  UPDATE tasks SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

CREATE TABLE processed_messages_new (
  source       TEXT NOT NULL
               CHECK (source IN ('gmail', 'gcalendar', 'outlook', 'teams', 'classroom')),
  source_id    TEXT NOT NULL,
  outcome      TEXT NOT NULL DEFAULT 'extracted'
               CHECK (outcome IN ('extracted', 'skipped', 'failed')),
  tasks_found  INTEGER NOT NULL DEFAULT 0,
  processed_at TEXT NOT NULL,
  attempts     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (source, source_id)
);

INSERT INTO processed_messages_new
  (source, source_id, outcome, tasks_found, processed_at, attempts)
  SELECT source, source_id, outcome, tasks_found, processed_at, attempts
  FROM processed_messages;

DROP TABLE processed_messages;
ALTER TABLE processed_messages_new RENAME TO processed_messages;
CREATE INDEX idx_processed_at ON processed_messages (processed_at);
