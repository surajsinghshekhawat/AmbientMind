export type KitKind = 'checklist' | 'outline' | 'skeleton'

/** Renderer-safe bits of node:path — gallery and overlay cannot import builtins. */
function fileExt(filename: string): string {
  const base = filename.replace(/\\/g, '/').split('/').pop() ?? filename
  const dot = base.lastIndexOf('.')
  return dot > 0 ? base.slice(dot) : ''
}

function fileStem(filename: string, ext: string): string {
  const base = filename.replace(/\\/g, '/').split('/').pop() ?? filename
  return ext && base.endsWith(ext) && base.length > ext.length ? base.slice(0, -ext.length) : base
}

function joinName(folder: string, name: string): string {
  if (!folder) return name
  const slash = folder.includes('\\') && !folder.includes('/') ? '\\' : '/'
  const root = folder.endsWith('/') || folder.endsWith('\\') ? folder.slice(0, -1) : folder
  return `${root}${slash}${name}`
}

export interface KitFile {
  kind: KitKind
  filename: string
  content: string
}

const FINISHED =
  /\b(here is|here's) (the )?(complete|full|finished) (solution|answer|report|code|assignment)\b|\bfinal (answer|code) below\b/i

const HELP_KIT =
  /^(?:help me start|start(?: the| a)? kit)(?:\s+(?:on|with|for)?\s*(.+))?$/i

export function parseKitQuery(message: string): { target: string } | null {
  const trimmed = message.trim().replace(/[.?!]+$/, '')
  const match = HELP_KIT.exec(trimmed)
  if (!match) return null
  return { target: (match[1] ?? '').replace(/^(?:the|a|an)\s+/i, '').replace(/\s+/g, ' ').trim() }
}

export function uniquePath(
  folder: string,
  filename: string,
  exists: (path: string) => boolean
): string {
  const ext = fileExt(filename)
  const stem = fileStem(filename, ext) || 'file'
  for (let n = 0; n < 100; n++) {
    const name = n === 0 ? `${stem}${ext}` : `${stem}-${n + 1}${ext}`
    const candidate = joinName(folder, name)
    if (!exists(candidate)) return candidate
  }
  throw new Error('Too many files with that name already.')
}

/** True when `file` is inside `folder` (never the folder itself, never `..`). */
export function pathInside(folder: string, file: string): boolean {
  const prefix = folder.endsWith('/') || folder.endsWith('\\') ? folder : folder + '/'
  const target = file.replace(/\\/g, '/')
  const root = prefix.replace(/\\/g, '/')
  if (target === root.slice(0, -1)) return false
  return target.startsWith(root)
}

export function gmailComposeUrl(input: { to?: string | null; subject: string; body: string }): string {
  const params = new URLSearchParams()
  params.set('view', 'cm')
  params.set('fs', '1')
  if (input.to?.trim()) params.set('to', input.to.trim())
  params.set('su', input.subject)
  params.set('body', input.body)
  return `https://mail.google.com/mail/?${params.toString()}`
}

export function looksLikeCode(title: string, pack: string): boolean {
  return /\b(code|program|implement|python|java|javascript|typescript|sql|schema|dbms|function|script|lab|homework)\b/i.test(
    `${title}\n${pack}`
  )
}

export function studySafe(content: string, kind: KitKind): boolean {
  if (!content.trim()) return false
  if (FINISHED.test(content)) return false
  if (kind === 'skeleton' && !/\bTODO\b/.test(content)) return false
  if (kind === 'checklist' && !/^\s*(?:[-*]|\d+\.)\s+/m.test(content)) return false
  if (kind === 'outline' && !/^\s*(?:#{1,3}\s+|(?:[-*]|\d+\.)\s+)/m.test(content)) return false
  const chunks = kind === 'checklist' ? content.split('\n') : content.split(/\n\s*\n/)
  const longest = chunks.reduce((max, part) => Math.max(max, part.trim().length), 0)
  if (kind !== 'skeleton' && longest > 900) return false
  return true
}

export function fallbackKit(input: {
  title: string
  deadline: string | null
  truth: string[]
  includeSkeleton: boolean
}): KitFile[] {
  const due = input.deadline
    ? new Date(input.deadline).toLocaleString(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit'
      })
    : 'the deadline in the brief'
  const fromTruth =
    input.truth.length > 0
      ? input.truth.map((line) => `- [ ] ${line}`).join('\n')
      : '- [ ] Note what the brief actually asks for'
  const files: KitFile[] = [
    {
      kind: 'checklist',
      filename: 'checklist.md',
      content: `# Checklist — ${input.title}

Study mode: a starting list, not the work itself. Due ${due}.

- [ ] Read the brief end to end
${fromTruth}
- [ ] Outline before drafting
- [ ] Draft a first pass in your own words
- [ ] Check the brief again before you submit
`
    },
    {
      kind: 'outline',
      filename: 'outline.md',
      content: `# Outline — ${input.title}

Study mode: headings only. Fill these in yourself.

1. What the brief asks for
2. What you already know
3. Gaps to look up
4. Draft (your own words)
5. Review against the checklist
`
    }
  ]
  if (input.includeSkeleton) {
    files.push({
      kind: 'skeleton',
      filename: 'starter.md',
      content: `# Starter — ${input.title}

Study mode: a skeleton with TODOs. Not a solution. Do not submit this as the finished work.

## Notes
- TODO: name the pieces the brief requires
- TODO: sketch how they connect
- TODO: list questions to ask, not answers to hand in

## First pass
- TODO: write a short plan in your own words
`
    })
  }
  return files.filter((file) => studySafe(file.content, file.kind))
}

export function followUpEmail(input: { title: string; to?: string | null }): {
  to: string | null
  subject: string
  body: string
} {
  return {
    to: input.to?.trim() || null,
    subject: `Question about ${input.title}`,
    body: `Hello,\n\nI have a question about “${input.title}” before I start. Could you clarify the brief?\n\nThanks`
  }
}
