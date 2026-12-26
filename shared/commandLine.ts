/**
 * One Freefall-style command per line. The planner writes these; instant
 * grammar produces the same lines. Guide may only point, say, or draw.
 */

export type CommandLine =
  | { verb: 'click'; x: number | null; y: number | null; button: 'left' | 'right'; count: number }
  | { verb: 'scroll'; dy: number }
  | { verb: 'type'; text: string }
  | { verb: 'press'; keys: string[] }
  | { verb: 'open'; target: string }
  | { verb: 'point'; query: string }
  | { verb: 'say'; text: string }
  | { verb: 'done'; text: string }

const ACTING = new Set(['click', 'scroll', 'type', 'press', 'open'])

export function isActingCommand(command: CommandLine): boolean {
  return ACTING.has(command.verb)
}

function unquote(raw: string): string {
  const text = raw.trim()
  if (text.length >= 2 && ((text[0] === '"' && text.endsWith('"')) || (text[0] === "'" && text.endsWith("'")))) {
    return text.slice(1, -1)
  }
  return text
}

export function parseCommandLine(line: string): CommandLine | null {
  const trimmed = line.trim().replace(/^[-*]\s+/, '')
  if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('```')) return null
  const match = /^([A-Za-z_]+)\b(.*)$/.exec(trimmed)
  if (!match) return null
  const verb = match[1]!.toLowerCase()
  const rest = match[2]!.trim()

  if (verb === 'click' || verb === 'double') {
    const nums = rest.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? []
    const button = /\bright\b/i.test(rest) ? 'right' : 'left'
    const count = verb === 'double' || /\bx2\b/i.test(rest) ? 2 : 1
    return { verb: 'click', x: nums[0] ?? null, y: nums[1] ?? null, button, count }
  }
  if (verb === 'scroll') {
    const nums = rest.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? []
    const dy = nums.length >= 4 ? nums[3]! : nums.length >= 1 ? nums[nums.length - 1]! : 360
    return { verb: 'scroll', dy }
  }
  if (verb === 'type') return rest ? { verb: 'type', text: unquote(rest) } : null
  if (verb === 'press') {
    const keys = rest.replace(/\+/g, ' ').split(/\s+/).filter(Boolean)
    return keys.length ? { verb: 'press', keys } : null
  }
  if (verb === 'open') return rest ? { verb: 'open', target: unquote(rest) } : null
  if (verb === 'point') return rest ? { verb: 'point', query: unquote(rest) } : null
  if (verb === 'say' || verb === 'done') return { verb, text: unquote(rest) }
  return null
}

export function parseCommandLines(text: string): CommandLine[] {
  return text
    .split(/\r?\n/)
    .map(parseCommandLine)
    .filter((line): line is CommandLine => line !== null)
    .slice(0, 8)
}
