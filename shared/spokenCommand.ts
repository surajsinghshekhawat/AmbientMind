const POLITE =
  /^(?:(?:hey[, ]+)?(?:ambi|ambient\s*mind)[,:]?\s+)?(?:please[, ]+)?(?:(?:can|could|would|will)\s+you\s+)?(?:please\s+)?/i

const LEAD_FILLER = /^(?:(?:ok(?:ay)?|so|well|um+|uh+|ah+|like)[,.]?\s+)+/i

const CORRECTION_START = /^(?:no+|nope|nah|wait|actually|sorry)\b/i
const NOT_A_TASK =
  /\b(?:wasn'?t|was not|isn'?t|is not|not)\s+(?:a\s+)?task\b|\bdon'?t add\b|\bdo not add\b|\bremove (?:it|that|this)\b|\bthat was wrong\b/i

const INNER_COMMAND =
  /\b((?:please\s+)?(?:just\s+)?(?:open|launch|start|click|press|tap|search|circle|box|highlight|move|hover|scroll|type)\b[\s\S]+)$/i

const TASK_LEAD = [
  /^(?:please\s+)?(?:can you\s+)?(?:please\s+)?/i,
  /^(?:(?:add|create|make|save)\s+(?:a\s+|an\s+)?(?:new\s+)?|(?:new|a)\s+)(?:task|todo|to-do|reminder)(?:\s+(?:to|for|called|that(?:\s+says)?))?\s*[:,-]?\s+/i,
  /^(?:set|add|put)\s+(?:a\s+)?reminder\s+(?:to\s+)?/i,
  /^(?:todo|to-do|task)\s*[:\-]?\s+/i,
  /^(?:note to self)\s*[:\-]?\s+/i,
  /^(?:please\s+)?(?:remind me to|remember to|don'?t forget to|do not forget to|i need to|i have to|need to)\s+/i,
  /^(?:please\s+)?remind me\s+/i
]

const TALK_LEAD =
  /^(?:(?:buddy|dude|bro)[,.]?\s+)?(?:(?:i told you(?: to)?|i told|i said(?: to)?|i asked you to|sorry[,.]?)\s+)*/i

/** Strip wake words, please/can-you, and trailing punctuation so commands match. */
export function normalizeSpoken(text: string): string {
  let spoken = text.trim().replace(/[.!?]+$/g, '').trim()
  spoken = spoken.replace(POLITE, '')
  spoken = spoken.replace(LEAD_FILLER, '')
  spoken = spoken.replace(TALK_LEAD, '')
  spoken = spoken.replace(/^(?:now|then)\s+/i, '')
  spoken = spoken.replace(/^just\s+/i, '')
  spoken = spoken.replace(/\s+please$/i, '')
  spoken = spoken.replace(/\b(?:remo|ramo)\b/gi, 'remove')
  spoken = spoken.replace(/\s*,\s*/g, ' ')
  return spoken.replace(/\s+/g, ' ').trim()
}

/** Last clause, so “I told you to remove it. Now remove both” still deletes. */
export function lastSpokenClause(text: string): string {
  const parts = text
    .split(/[.!?]+/)
    .map((part) => part.trim())
    .filter(Boolean)
  return parts.at(-1) ?? text.trim()
}

/** Drop “okay add a task remind me to” so the saved title is the thing to do. */
export function stripTaskLead(text: string): string {
  let title = text.trim()
  let previous = ''
  while (title && title !== previous) {
    previous = title
    title = normalizeSpoken(title)
    for (const lead of TASK_LEAD) title = title.replace(lead, '').trim()
  }
  return title
}

function extractCommandClause(text: string): string {
  const inner = INNER_COMMAND.exec(text)
  if (inner?.[1]) return normalizeSpoken(inner[1])
  const parts = text.split(/[,;]|,\s*and\s+|\s+and\s+/i)
  for (let i = parts.length - 1; i >= 0; i--) {
    const piece = normalizeSpoken(parts[i] ?? '')
    if (/^(?:open|launch|start|click|press|search|circle|box|highlight|move|hover)\b/i.test(piece)) {
      return piece
    }
  }
  return ''
}

/** “No, just open Chrome” / “that wasn’t a task, remove it”. */
export function parseCorrection(text: string): { undo: true; rest: string } | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  if (!CORRECTION_START.test(trimmed) && !NOT_A_TASK.test(trimmed)) return null
  return { undo: true, rest: extractCommandClause(trimmed) }
}
