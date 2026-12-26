import { stripSpokenFillers } from './spokenFillers'

export type DeviceAsk =
  | { kind: 'time' }
  | { kind: 'date' }
  | { kind: 'battery' }
  | { kind: 'model' }
  | { kind: 'memory' }
  | { kind: 'bluetooth'; on: boolean | null }
  | { kind: 'wifi'; on: boolean | null }

const TIME =
  /^(?:what(?:'s| is|s)?(?: the)? time(?: is it)?|what time is it|current time|tell me the time)\??$/i
const DATE =
  /^(?:what(?:'s| is|s)?(?: the)? date(?: today)?|what day is it|today'?s date)\??$/i
const BATTERY =
  /^(?:what(?:'s| is|s)?(?: my)?(?: battery| charge)(?: (?:percent|percentage|level|left))?|how(?:'s| is)(?: my)? battery|battery(?: percentage| level)?)\??$/i
const MODEL =
  /^(?:what|which)\b.+\b(?:model|llm|language model)\b|\blarge language\b/i
const MEMORY =
  /^(?:what do you know about me|who am i|what do you remember about me|tell me what you know about me)\??$/i
const RADIO =
  /^(?:(?:turn|switch|set)\s+)?(bluetooth|wi-?fi|wifi)\s+(on|off)$|^(?:turn|switch)\s+(on|off)\s+(bluetooth|wi-?fi|wifi)$|^(?:enable|disable)\s+(bluetooth|wi-?fi|wifi)$|^(?:is\s+)?(bluetooth|wi-?fi|wifi)\s+(?:on|off|status)\??$|^(?:what(?:'s| is)(?: the)? status of\s+)?(bluetooth|wi-?fi|wifi)\??$/i

function radioName(raw: string): 'bluetooth' | 'wifi' {
  return /wi-?fi|wifi/i.test(raw) ? 'wifi' : 'bluetooth'
}

/** Clock, battery, model, memory, Bluetooth, and Wi-Fi. Answered in code, not by the model. */
export function matchDeviceAsk(text: string): DeviceAsk | null {
  const line = stripSpokenFillers(text).replace(/[?.!]+$/g, '').trim()
  if (!line) return null
  if (TIME.test(line) || TIME.test(`${line}?`)) return { kind: 'time' }
  if (DATE.test(line) || DATE.test(`${line}?`)) return { kind: 'date' }
  if (BATTERY.test(line) || BATTERY.test(`${line}?`)) return { kind: 'battery' }
  if (
    MODEL.test(line) ||
    /\b(?:what|which)\b.+\b(?:model|llm|language model)\b/i.test(line) ||
    /\blarge language\b/i.test(line)
  ) {
    return { kind: 'model' }
  }
  if (MEMORY.test(line) || MEMORY.test(`${line}?`)) return { kind: 'memory' }

  const radio = RADIO.exec(line)
  if (radio) {
    const name = radioName(radio[1] || radio[4] || radio[6] || radio[7] || radio[8] || '')
    if (!name) return null
    if (radio[2]) return { kind: name, on: radio[2].toLowerCase() === 'on' }
    if (radio[3] && radio[4]) return { kind: name, on: radio[3].toLowerCase() === 'on' }
    if (radio[5] && radio[6]) return { kind: name, on: radio[5].toLowerCase() === 'enable' }
    return { kind: name, on: null }
  }
  if (/^(?:turn|switch)\s+on\s+bluetooth$/i.test(line) || /^bluetooth\s+on$/i.test(line)) {
    return { kind: 'bluetooth', on: true }
  }
  if (/^(?:turn|switch)\s+off\s+bluetooth$/i.test(line) || /^bluetooth\s+off$/i.test(line)) {
    return { kind: 'bluetooth', on: false }
  }
  return null
}

export function formatClock(now: Date): string {
  return now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

export function formatDay(now: Date): string {
  return now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
}

export function describeMemory(input: {
  name: string
  aboutMe: string
  role: string | null
  facts: readonly string[]
}): string {
  const lines: string[] = []
  if (input.name.trim()) lines.push(`Your name is ${input.name.trim()}.`)
  if (input.role) lines.push(`You are a ${input.role}.`)
  if (input.aboutMe.trim()) lines.push(input.aboutMe.trim())
  for (const fact of input.facts.slice(0, 8)) lines.push(fact)
  if (!lines.length) return 'I do not have a profile or saved facts about you yet. You can write About me in Settings, or say “remember that …”.'
  return lines.join(' ')
}
