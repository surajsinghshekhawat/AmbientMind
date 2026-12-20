-- Named course folders the user linked. Indexing never walks outside `folder`.
CREATE TABLE courses (
  id         TEXT PRIMARY KEY,
  title      TEXT NOT NULL,
  folder     TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX idx_courses_folder ON courses (folder);

-- A folder we are allowed to read: a course, or a session workspace.
CREATE TABLE indexed_roots (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL CHECK (kind IN ('course', 'workspace')),
  owner_id   TEXT NOT NULL,
  folder     TEXT NOT NULL,
  indexed_at TEXT,
  UNIQUE (kind, owner_id)
);

CREATE INDEX idx_indexed_roots_folder ON indexed_roots (folder);

CREATE TABLE indexed_files (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  root_id    TEXT NOT NULL,
  path       TEXT NOT NULL,
  mtime      TEXT NOT NULL,
  size       INTEGER NOT NULL,
  kind       TEXT NOT NULL,
  FOREIGN KEY (root_id) REFERENCES indexed_roots(id) ON DELETE CASCADE,
  UNIQUE (root_id, path)
);

CREATE TABLE file_chunks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  file_id     INTEGER NOT NULL,
  chunk_index INTEGER NOT NULL,
  text        TEXT NOT NULL,
  FOREIGN KEY (file_id) REFERENCES indexed_files(id) ON DELETE CASCADE
);

CREATE INDEX idx_file_chunks_file ON file_chunks (file_id, chunk_index);

CREATE VIRTUAL TABLE file_chunk_vectors USING vec0(embedding float[768]);
