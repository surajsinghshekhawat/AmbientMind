import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Research keys live in gitignored `.env` (repo root) or `research/.env`.
 * Existing process.env wins, so a shell export still overrides the file.
 */
export function loadResearchEnv(root = process.cwd()): void {
  for (const relative of ['.env', 'research/.env']) {
    const path = resolve(root, relative)
    if (!existsSync(path)) continue
    for (const line of readFileSync(path, 'utf8').split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const cut = trimmed.indexOf('=')
      if (cut < 1) continue
      const key = trimmed.slice(0, cut).trim()
      let value = trimmed.slice(cut + 1).trim()
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1)
      }
      if (process.env[key] === undefined) process.env[key] = value
    }
  }
}
