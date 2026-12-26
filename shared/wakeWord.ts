export const WAKE_PHRASE = 'Ambi'

const NAME = '(?:ambi|amby|ambie|ambee|ambe)'
const WAKE = new RegExp(
  `(?:^|[^\\w])(?:(?:uh|um|er|ah|so|well|like|a)[,.]?\\s+)*(?:(?:hey|hi|ok|okay|yo)[,.]?\\s+)?${NAME}\\b[\\s,.:;!?-]*`,
  'i'
)

export interface WakeParse {
  matched: boolean
  command: string
}

/** Local wake phrase. Speech without it is never treated as a command. */
export function parseWakeUtterance(text: string): WakeParse {
  const trimmed = text.trim()
  if (!trimmed) return { matched: false, command: '' }
  const match = WAKE.exec(trimmed)
  if (!match || match.index === undefined) return { matched: false, command: '' }
  const command = trimmed.slice(match.index + match[0].length).trim()
  return { matched: true, command }
}

const CLOSE =
  /^(?:that'?s all|that is all|goodbye|good bye|bye|stop listening|never mind|nevermind|cancel|i'?m done|we'?re done)[.!?]*$/i

export function isWakeClose(text: string): boolean {
  return CLOSE.test(text.trim())
}
