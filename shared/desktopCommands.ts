/** App names we will launch without a model. Paths stay with typed open_path. */
export const MAC_APPS: Record<string, string> = {
  safari: 'Safari',
  chrome: 'Google Chrome',
  'google chrome': 'Google Chrome',
  firefox: 'Firefox',
  preview: 'Preview',
  finder: 'Finder',
  mail: 'Mail',
  calendar: 'Calendar',
  notes: 'Notes',
  terminal: 'Terminal',
  vscode: 'Visual Studio Code',
  'vs code': 'Visual Studio Code',
  'visual studio code': 'Visual Studio Code',
  word: 'Microsoft Word',
  'microsoft word': 'Microsoft Word',
  excel: 'Microsoft Excel',
  'microsoft excel': 'Microsoft Excel',
  powerpoint: 'Microsoft PowerPoint',
  pages: 'Pages',
  numbers: 'Numbers',
  keynote: 'Keynote',
  zoom: 'zoom.us',
  slack: 'Slack',
  discord: 'Discord',
  spotify: 'Spotify',
  settings: 'System Settings',
  'system settings': 'System Settings',
  'system preferences': 'System Settings'
}

export const WIN_APPS: Record<string, string> = {
  chrome: 'chrome',
  'google chrome': 'chrome',
  edge: 'msedge',
  'microsoft edge': 'msedge',
  firefox: 'firefox',
  notepad: 'notepad',
  explorer: 'explorer',
  files: 'explorer',
  word: 'winword',
  excel: 'excel',
  powerpoint: 'powerpnt',
  vscode: 'code',
  'vs code': 'code',
  calc: 'calc',
  calculator: 'calc',
  settings: 'ms-settings:',
  mail: 'outlookmail:',
  calendar: 'outlookcal:'
}

const ALIASES: Record<string, string> = {
  'google chrome': 'chrome',
  'microsoft edge': 'edge',
  'microsoft word': 'word',
  'microsoft excel': 'excel',
  'visual studio code': 'vscode',
  'vs code': 'vscode',
  'web browser': 'safari',
  browser: 'safari'
}

export function normalizeAppQuery(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\.app$/i, '')
    .replace(/\s+(?:application|app)$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function resolveAppName(name: string, os: 'mac' | 'win' | 'linux'): string | null {
  const key = normalizeAppQuery(name)
  if (!key) return null
  const table = os === 'win' ? WIN_APPS : MAC_APPS
  if (table[key]) return table[key]
  const alias = ALIASES[key]
  if (alias && table[alias]) return table[alias]
  if (os === 'win' && alias === 'safari') return table.edge ?? 'msedge'
  return null
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

/**
 * Match a spoken name to one installed app. Exact name first, then every
 * query word is a whole word of the app name (Freefall’s word match).
 * Two hits at the same tier is ambiguous and matches nothing.
 */
export function matchInstalledApp(query: string, installed: string[]): string | null {
  const want = normalizeAppQuery(query)
  if (!want) return null
  const exact = installed.filter((name) => normalizeAppQuery(name) === want)
  if (exact.length === 1) return exact[0] ?? null
  if (exact.length > 1) return null
  const need = words(want)
  if (!need.length || need.join('').length < 3) return null
  const hits = installed.filter((name) => {
    const have = new Set(words(name))
    return need.every((word) => have.has(word))
  })
  return hits.length === 1 ? (hits[0] ?? null) : null
}
