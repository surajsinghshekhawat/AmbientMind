-- Messages the sync considered but did not put on the working list, with a
-- reason already known at filter time. No model call is stored here.
CREATE TABLE skip_log (
  id         TEXT PRIMARY KEY,
  source     TEXT NOT NULL,
  source_id  TEXT NOT NULL,
  subject    TEXT NOT NULL DEFAULT '',
  sender     TEXT NOT NULL DEFAULT '',
  reason     TEXT NOT NULL
             CHECK (reason IN ('bulk', 'gate_no', 'low_confidence', 'authority_blocked', 'classroom_email')),
  detail     TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX idx_skip_log_source ON skip_log (source, source_id);
CREATE INDEX idx_skip_log_created ON skip_log (created_at DESC);
