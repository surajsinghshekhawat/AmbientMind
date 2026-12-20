import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { allowedFile, chunkText, indexedKind, MAX_DEPTH, MAX_FILE_BYTES, MAX_FILES, skipDirName } from '@shared/fileIndex'
import { docxText, pptxText } from '@shared/officeXml'
import { EMBEDDING_DIM } from './vectorStore'
import { embed } from './ollama'
import { helperHas, helperRequest } from '../native/helper'
import { getTaskStore } from './taskStore'

export interface IndexReport {
  rootId: string
  folder: string
  files: number
  chunks: number
  skipped: number
  errors: string[]
}

export type PdfReader = (path: string) => Promise<string>
export type FileEmbedder = (text: string, model?: string) => Promise<number[]>

let pdfReader: PdfReader | null = null
let fileEmbedder: FileEmbedder | null = null

export function setPdfReader(next: PdfReader | null) {
  pdfReader = next
}

export function setFileEmbedder(next: FileEmbedder | null) {
  fileEmbedder = next
}

async function defaultPdf(path: string): Promise<string> {
  if (pdfReader) return pdfReader(path)
  if (!helperHas('pdf')) return ''
  const result = await helperRequest('pdf.text', { path }, { timeoutMs: 30_000 })
  return typeof result.text === 'string' ? result.text : ''
}

async function embedChunk(text: string, model?: string): Promise<number[]> {
  if (fileEmbedder) return fileEmbedder(text, model)
  return embed(text, model, 'document')
}

function toRowId(id: number): bigint {
  return BigInt(id)
}

function resolveInside(folder: string, file: string): string | null {
  try {
    const root = realpathSync(folder)
    const target = realpathSync(file)
    return allowedFile(root, target) ? target : null
  } catch {
    return null
  }
}

function walk(folder: string): { path: string; mtime: string; size: number; kind: NonNullable<ReturnType<typeof indexedKind>> }[] {
  const found: { path: string; mtime: string; size: number; kind: NonNullable<ReturnType<typeof indexedKind>> }[] = []
  const visit = (dir: string, depth: number) => {
    if (found.length >= MAX_FILES || depth > MAX_DEPTH) return
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (found.length >= MAX_FILES) return
      if (entry.name === '.' || entry.name === '..') continue
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        if (skipDirName(entry.name)) continue
        visit(full, depth + 1)
        continue
      }
      if (!entry.isFile()) continue
      const kind = indexedKind(entry.name)
      if (!kind) continue
      const allowed = resolveInside(folder, full)
      if (!allowed) continue
      try {
        const stat = statSync(allowed)
        if (stat.size > MAX_FILE_BYTES) continue
        found.push({ path: allowed, mtime: stat.mtime.toISOString(), size: stat.size, kind })
      } catch {
        // Unreadable file: skip.
      }
    }
  }
  visit(folder, 0)
  return found
}

async function readFileText(path: string, kind: NonNullable<ReturnType<typeof indexedKind>>): Promise<string> {
  if (kind === 'text' || kind === 'code') return readFileSync(path, 'utf8')
  const buf = readFileSync(path)
  if (kind === 'docx') return docxText(buf)
  if (kind === 'pptx') return pptxText(buf)
  return defaultPdf(path)
}

function dropFile(fileId: number) {
  const db = getTaskStore()
  const chunks = db.prepare<[number], { id: number }>(`SELECT id FROM file_chunks WHERE file_id = ?`).all(fileId)
  const dropVec = db.prepare(`DELETE FROM file_chunk_vectors WHERE rowid = ?`)
  for (const chunk of chunks) dropVec.run(toRowId(chunk.id))
  db.prepare(`DELETE FROM file_chunks WHERE file_id = ?`).run(fileId)
  db.prepare(`DELETE FROM indexed_files WHERE id = ?`).run(fileId)
}

function ensureRoot(kind: 'course' | 'workspace', ownerId: string, folder: string): string {
  const db = getTaskStore()
  const existing = db
    .prepare<[string, string], { id: string }>(`SELECT id FROM indexed_roots WHERE kind = ? AND owner_id = ?`)
    .get(kind, ownerId)
  if (existing) {
    db.prepare(`UPDATE indexed_roots SET folder = ? WHERE id = ?`).run(folder, existing.id)
    return existing.id
  }
  const id = randomUUID()
  db.prepare(`INSERT INTO indexed_roots (id, kind, owner_id, folder, indexed_at) VALUES (?, ?, ?, ?, NULL)`).run(
    id,
    kind,
    ownerId,
    folder
  )
  return id
}

export function dropRoot(kind: 'course' | 'workspace', ownerId: string): void {
  const db = getTaskStore()
  const root = db
    .prepare<[string, string], { id: string }>(`SELECT id FROM indexed_roots WHERE kind = ? AND owner_id = ?`)
    .get(kind, ownerId)
  if (!root) return
  const files = db.prepare<[string], { id: number }>(`SELECT id FROM indexed_files WHERE root_id = ?`).all(root.id)
  for (const file of files) dropFile(file.id)
  db.prepare(`DELETE FROM indexed_roots WHERE id = ?`).run(root.id)
}

export async function indexFolder(
  kind: 'course' | 'workspace',
  ownerId: string,
  folder: string,
  options: { embedModel?: string } = {}
): Promise<IndexReport> {
  const report: IndexReport = { rootId: '', folder, files: 0, chunks: 0, skipped: 0, errors: [] }
  let root: string
  try {
    root = realpathSync(folder)
  } catch (err) {
    report.errors.push((err as Error).message)
    return report
  }
  const rootId = ensureRoot(kind, ownerId, root)
  report.rootId = rootId
  const db = getTaskStore()
  const seen = new Set<string>()
  const listed = walk(root)

  for (const file of listed) {
    seen.add(file.path)
    const existing = db
      .prepare<[string, string], { id: number; mtime: string; size: number }>(
        `SELECT id, mtime, size FROM indexed_files WHERE root_id = ? AND path = ?`
      )
      .get(rootId, file.path)
    if (existing && existing.mtime === file.mtime && existing.size === file.size) {
      report.skipped++
      continue
    }
    if (existing) dropFile(existing.id)
    let text = ''
    try {
      text = await readFileText(file.path, file.kind)
    } catch (err) {
      report.errors.push(`${file.path}: ${(err as Error).message}`)
      continue
    }
    const chunks = chunkText(text)
    if (chunks.length === 0) {
      report.skipped++
      continue
    }
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO indexed_files (root_id, path, mtime, size, kind) VALUES (?, ?, ?, ?, ?)`
      )
      .run(rootId, file.path, file.mtime, file.size, file.kind)
    const fileId = Number(lastInsertRowid)
    report.files++
    for (let i = 0; i < chunks.length; i++) {
      const { lastInsertRowid: chunkId } = db
        .prepare(`INSERT INTO file_chunks (file_id, chunk_index, text) VALUES (?, ?, ?)`)
        .run(fileId, i, chunks[i])
      report.chunks++
      try {
        const vector = await embedChunk(chunks[i]!, options.embedModel)
        if (vector.length !== EMBEDDING_DIM) continue
        db.prepare(`INSERT INTO file_chunk_vectors (rowid, embedding) VALUES (?, ?)`).run(
          toRowId(Number(chunkId)),
          new Float32Array(vector)
        )
      } catch (err) {
        report.errors.push(`embed ${file.path}#${i}: ${(err as Error).message}`)
      }
    }
  }

  const stale = db
    .prepare<[string], { id: number; path: string }>(`SELECT id, path FROM indexed_files WHERE root_id = ?`)
    .all(rootId)
  for (const file of stale) {
    if (!seen.has(file.path)) dropFile(file.id)
  }
  db.prepare(`UPDATE indexed_roots SET indexed_at = ? WHERE id = ?`).run(new Date().toISOString(), rootId)
  return report
}

export interface FileHit {
  path: string
  text: string
  distance: number
}

export function nearestChunks(embedding: number[], folder: string | null, limit = 5): FileHit[] {
  if (embedding.length !== EMBEDDING_DIM) return []
  const db = getTaskStore()
  const rows = db
    .prepare<
      [Float32Array, number],
      { path: string; text: string; distance: number; folder: string }
    >(
      `SELECT f.path, c.text, v.distance, r.folder
         FROM file_chunk_vectors v
         JOIN file_chunks c ON c.id = v.rowid
         JOIN indexed_files f ON f.id = c.file_id
         JOIN indexed_roots r ON r.id = f.root_id
        WHERE v.embedding MATCH ? AND k = ?
        ORDER BY v.distance`
    )
    .all(new Float32Array(embedding), Math.max(limit * 4, limit))
  const filtered = folder
    ? rows.filter((row) => {
        try {
          return allowedFile(realpathSync(folder), row.path)
        } catch {
          return false
        }
      })
    : rows
  return filtered.slice(0, limit).map((row) => ({ path: row.path, text: row.text, distance: row.distance }))
}

export async function searchFolder(
  query: string,
  folder: string,
  options: { embedModel?: string; limit?: number } = {}
): Promise<FileHit[]> {
  try {
    const vector = await embed(query, options.embedModel, 'query')
    return nearestChunks(vector, folder, options.limit ?? 5)
  } catch {
    return []
  }
}
