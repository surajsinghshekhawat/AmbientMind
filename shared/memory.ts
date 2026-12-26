export type MemoryRole = 'student' | 'teacher' | 'both'
export type MemorySource = 'user' | 'inferred' | 'classroom'

export interface MemoryFact {
  id: string
  text: string
  source: MemorySource
}

export interface MemoryProfile {
  role: MemoryRole | null
  displayName: string
}

const MAX_FACTS = 5

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(' ')
    .filter((word) => word.length > 2)
}

function score(query: string, fact: string): number {
  const wanted = new Set(tokens(query))
  if (wanted.size === 0) return 0
  const have = tokens(fact)
  return have.filter((word) => wanted.has(word)).length
}

/** Short prompt block. Never dump the whole store into a small model. */
export function packMemory(input: {
  role: MemoryRole | null
  aboutMe: string
  query: string
  facts: readonly MemoryFact[]
}): string {
  const lines: string[] = []
  if (input.role) lines.push(`Role: ${input.role}`)
  const about = input.aboutMe.trim()
  if (about) lines.push(about)
  const ranked = [...input.facts]
    .map((fact) => ({ fact, n: score(input.query, fact.text) }))
    .filter((row) => row.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, MAX_FACTS)
  for (const row of ranked) lines.push(`- ${row.fact.text}`)
  return lines.join('\n')
}
