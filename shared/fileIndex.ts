import { pathInside } from './startKit'

function fileExt(path: string): string {
  const base = path.replace(/\\/g, '/').split('/').pop() ?? path
  const dot = base.lastIndexOf('.')
  return dot > 0 ? base.slice(dot) : ''
}

export const TEXT_EXTS = new Set(['.md', '.markdown', '.txt', '.text'])
export const CODE_EXTS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.py',
  '.java',
  '.c',
  '.h',
  '.cpp',
  '.cc',
  '.hpp',
  '.go',
  '.rs',
  '.sql',
  '.swift',
  '.kt',
  '.rb',
  '.sh'
])
export const OFFICE_EXTS = new Set(['.docx', '.pptx'])
export const PDF_EXTS = new Set(['.pdf'])

const SKIP_DIR = new Set([
  'node_modules',
  '.git',
  '.svn',
  '.hg',
  '.local',
  'dist',
  'out',
  'build',
  '__pycache__',
  '.venv',
  'venv'
])

export const MAX_FILE_BYTES = 2 * 1024 * 1024
export const MAX_FILES = 400
export const MAX_DEPTH = 6
export const CHUNK_CHARS = 800
export const CHUNK_OVERLAP = 100

export type IndexedKind = 'text' | 'code' | 'docx' | 'pptx' | 'pdf'

export interface Course {
  id: string
  title: string
  folder: string
  createdAt: string
  updatedAt: string
}

export function indexedKind(path: string): IndexedKind | null {
  const ext = fileExt(path).toLowerCase()
  if (TEXT_EXTS.has(ext)) return 'text'
  if (CODE_EXTS.has(ext)) return 'code'
  if (ext === '.docx') return 'docx'
  if (ext === '.pptx') return 'pptx'
  if (PDF_EXTS.has(ext)) return 'pdf'
  return null
}

export function skipDirName(name: string): boolean {
  return SKIP_DIR.has(name) || name.startsWith('.')
}

/**
 * True when `file` is inside `folder` after both have been resolved. The
 * folder itself is not a file we index. Symlinks that escape are rejected
 * because the caller passes realpath'd strings.
 */
export function allowedFile(folder: string, file: string): boolean {
  return pathInside(folder, file)
}

export function chunkText(text: string, size = CHUNK_CHARS, overlap = CHUNK_OVERLAP): string[] {
  const trimmed = text.replace(/\u0000/g, '').trim()
  if (!trimmed) return []
  if (trimmed.length <= size) return [trimmed]
  const chunks: string[] = []
  let start = 0
  while (start < trimmed.length) {
    const end = Math.min(trimmed.length, start + size)
    chunks.push(trimmed.slice(start, end).trim())
    if (end >= trimmed.length) break
    start = Math.max(end - overlap, start + 1)
  }
  return chunks.filter(Boolean)
}
