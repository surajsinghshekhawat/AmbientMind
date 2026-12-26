import { readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { os } from '../platform'

function listDir(dir: string): string[] {
  try {
    return readdirSync(dir)
  } catch {
    return []
  }
}

function macApps(): string[] {
  const roots = ['/Applications', '/System/Applications', join(homedir(), 'Applications')]
  const names = new Set<string>()
  for (const root of roots) {
    for (const entry of listDir(root)) {
      if (entry.toLowerCase().endsWith('.app')) names.add(entry.replace(/\.app$/i, ''))
      else {
        for (const inner of listDir(join(root, entry))) {
          if (inner.toLowerCase().endsWith('.app')) names.add(inner.replace(/\.app$/i, ''))
        }
      }
    }
  }
  return [...names]
}

function winApps(): string[] {
  const roots = [
    join(process.env.ProgramData ?? 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    join(process.env.AppData ?? join(homedir(), 'AppData', 'Roaming'), 'Microsoft', 'Windows', 'Start Menu', 'Programs')
  ]
  const names = new Set<string>()
  const walk = (dir: string, depth: number) => {
    if (depth > 3) return
    for (const entry of listDir(dir)) {
      if (entry.toLowerCase().endsWith('.lnk')) names.add(entry.replace(/\.lnk$/i, ''))
      else walk(join(dir, entry), depth + 1)
    }
  }
  for (const root of roots) walk(root, 0)
  return [...names]
}

/** Display names of apps installed on this machine. */
export function listInstalledApps(): string[] {
  if (os === 'mac') return macApps()
  if (os === 'win') return winApps()
  return []
}
