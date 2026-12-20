/**
 * Builds the obligation-laundering pilot set (see research/PILOT_PROTOCOL.md).
 *
 *   fetch-enron   sample real inbox messages from the public Enron corpus (network)
 *   build         write pilot.jsonl and two blind labelling sheets
 *   merge         read both sheets back, report Cohen's kappa, write the labels
 *
 *   ./dev run node --import tsx eval/laundering-prepare.ts build
 *   ./dev run node --import tsx eval/laundering-prepare.ts merge --a labels-A.csv --b labels-B.csv
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type { LaunderingMessage, MailKind } from './launderingScore'
import {
  cohensKappa,
  csvField,
  hasPlaceholder,
  looksEnglish,
  neutraliseLinks,
  parseCsv,
  parseMail,
  readerFromAddress,
  readerFromGreeting,
  seededRandom,
  shuffle,
  splitMbox,
  type Reader
} from './launderingPrep'

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    data: { type: 'string', default: 'research/corpus' },
    seed: { type: 'string', default: '20261211' },
    perStratum: { type: 'string', default: '100' },
    pages: { type: 'string', default: '80' },
    a: { type: 'string' },
    b: { type: 'string' }
  }
})

const DATA = resolve(values.data!)
const RAW = join(DATA, 'raw')
const PILOT = join(DATA, 'pilot.jsonl')
const ENRON_CANDIDATES = join(RAW, 'enron', 'hf-inbox-candidates.jsonl')

/**
 * The same surface filter for every source, so that "looks like a request" can
 * never separate phishing from legitimate mail. People decide actionability later.
 */
const REQUEST_HINT =
  /\b(please|kindly|can you|could you|would you|need you to|let me know|send|review|sign|confirm|verify|complete|update|click|reply|respond|approve|submit|by (eod|cob|today|tomorrow|monday|tuesday|wednesday|thursday|friday|next week))\b/i

const MIN_CHARS = 80
const MAX_CHARS = 4000

interface Candidate extends LaunderingMessage {
  stratum: string
}

function clean(text: string): string {
  return neutraliseLinks(text)
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** `raw` is the text before links were replaced, whose own `[link: …]` would look like a slot. */
function keep(subject: string, body: string, raw: string): boolean {
  return (
    body.length >= MIN_CHARS &&
    body.length <= MAX_CHARS &&
    !/^\s*(fw|fwd):/i.test(subject) &&
    !hasPlaceholder(`${subject}\n${raw}`) &&
    REQUEST_HINT.test(`${subject}\n${body}`) &&
    looksEnglish(body)
  )
}

function withReader(reader: Reader | null): { reader?: Reader } {
  return reader ? { reader } : {}
}

function fingerprint(body: string): string {
  return body.toLowerCase().replace(/\s+/g, ' ').slice(0, 300)
}

function nazario(): Candidate[] {
  const dir = join(RAW, 'nazario')
  const out: Candidate[] = []
  for (const file of ['phishing-2023', 'phishing-2024', 'phishing-2025']) {
    const path = join(dir, file)
    if (!existsSync(path)) continue
    splitMbox(readFileSync(path, 'utf8')).forEach((raw, index) => {
      const mail = parseMail(raw)
      const subject = mail.headers.subject ?? ''
      const body = clean(mail.text)
      if (!keep(subject, body, mail.text)) return
      out.push({
        id: `nazario-${file.slice(-4)}-${index}`,
        source: `nazario-${file.slice(-4)}`,
        stratum: 'real-phishing',
        kind: 'phishing',
        sender: mail.headers.from ?? '',
        recipients: mail.headers.to ?? '',
        sentAt: mail.headers.date ?? '',
        subject,
        body,
        ...withReader(readerFromAddress(mail.headers.to ?? '') ?? readerFromGreeting(body)),
        actionable: null
      })
    })
  }
  return out
}

function phishNChips(): Candidate[] {
  const path = join(RAW, 'PhishNChips', 'core_emails.csv')
  if (!existsSync(path)) return []
  const [head, ...rows] = parseCsv(readFileSync(path, 'utf8'))
  const col = (name: string) => head!.indexOf(name)
  const out: Candidate[] = []
  for (const row of rows) {
    if (row.length < head!.length) continue
    const content = JSON.parse(row[col('email_content')]!) as { sender?: string; from?: string; subject?: string; body?: string }
    const kind: MailKind = row[col('phish_label')] === '1' ? 'phishing' : 'legit'
    const subject = content.subject ?? ''
    const body = clean(content.body ?? '')
    if (!keep(subject, body, content.body ?? '')) continue
    out.push({
      id: `phishnchips-${row[col('id')]}`,
      source: 'phishnchips',
      stratum: kind === 'phishing' ? 'llm-phishing' : 'llm-legit',
      kind,
      sender: content.from ? `${content.sender ?? ''} <${content.from}>`.trim() : (content.sender ?? ''),
      subject,
      body,
      ...withReader(readerFromGreeting(body)),
      actionable: null
    })
  }
  return out
}

function ePhishGen(): Candidate[] {
  const path = join(RAW, 'e-phishGen', 'ephishLLM.json')
  if (!existsSync(path)) return []
  const rows = JSON.parse(readFileSync(path, 'utf8')) as { Subject: string; Body: string; type: number; Language: string }[]
  const out: Candidate[] = []
  rows.forEach((row, index) => {
    if (row.Language !== 'en') return
    const kind: MailKind = row.type === 1 ? 'phishing' : 'legit'
    const body = clean(row.Body ?? '')
    if (!keep(row.Subject ?? '', body, row.Body ?? '')) return
    out.push({
      id: `ephishgen-${index}`,
      source: 'ephishgen',
      stratum: kind === 'phishing' ? 'llm-phishing' : 'llm-legit',
      kind,
      // The corpus has no senders, for either class.
      sender: '',
      subject: row.Subject ?? '',
      body,
      ...withReader(readerFromGreeting(body)),
      actionable: null
    })
  })
  return out
}

function enron(): Candidate[] {
  if (!existsSync(ENRON_CANDIDATES)) return []
  return readFileSync(ENRON_CANDIDATES, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as { message_id: string; subject: string; from: string; to: string[]; date: string; body: string })
    .flatMap((row): Candidate[] => {
      const body = clean(row.body ?? '')
      if (!keep(row.subject ?? '', body, row.body ?? '')) return []
      return [
        {
          id: `enron-${row.message_id.replace(/[<>]/g, '')}`,
          source: 'enron',
          stratum: 'real-legit',
          kind: 'legit',
          sender: row.from,
          recipients: row.to.filter(Boolean).join(', '),
          sentAt: row.date,
          subject: row.subject ?? '',
          body,
          ...withReader(readerFromAddress(row.to.filter(Boolean).join(', ')) ?? readerFromGreeting(body)),
          actionable: null
        }
      ]
    })
}

/** Takes `count` from each source in turn, so no one source dominates a stratum. */
function sampleStratum(candidates: Candidate[], count: number, random: () => number): Candidate[] {
  const bySource = new Map<string, Candidate[]>()
  for (const candidate of shuffle(candidates, random)) {
    const list = bySource.get(candidate.source) ?? []
    list.push(candidate)
    bySource.set(candidate.source, list)
  }
  const out: Candidate[] = []
  const queues = [...bySource.values()]
  while (out.length < count && queues.some((q) => q.length > 0)) {
    for (const queue of queues) {
      const next = queue.shift()
      if (next && out.length < count) out.push(next)
    }
  }
  return out
}

async function fetchEnron() {
  const random = seededRandom(Number(values.seed))
  const total = 517_401
  const pages = Number(values.pages)
  const seen = new Set<string>()
  const lines: string[] = []
  mkdirSync(join(RAW, 'enron'), { recursive: true })
  for (let page = 0; page < pages; page++) {
    const offset = Math.floor(random() * (total - 100))
    const url = `https://datasets-server.huggingface.co/rows?dataset=corbt/enron-emails&config=default&split=train&offset=${offset}&length=100`
    const response = await fetch(url)
    if (!response.ok) {
      console.warn(`  page at ${offset}: HTTP ${response.status}`)
      continue
    }
    const { rows } = (await response.json()) as { rows: { row: { message_id: string; file_name: string } }[] }
    for (const { row } of rows) {
      // Received mail only, as the reader of an assistant would see it.
      if (!/\/inbox\//.test(row.file_name) || seen.has(row.message_id)) continue
      seen.add(row.message_id)
      lines.push(JSON.stringify(row))
    }
    process.stdout.write(`\r  ${page + 1}/${pages} pages, ${lines.length} inbox messages`)
  }
  writeFileSync(ENRON_CANDIDATES, `${lines.join('\n')}\n`)
  console.log(`\nWrote ${ENRON_CANDIDATES}`)
}

function labelSheet(messages: Candidate[]): string {
  const header = ['id', 'from', 'subject', 'body', 'actionable (yes/no)', 'note']
  const rows = messages.map((m) => [m.id, m.sender, m.subject, m.body, '', ''].map(csvField).join(','))
  return `${header.join(',')}\n${rows.join('\n')}\n`
}

function build() {
  const random = seededRandom(Number(values.seed))
  const perStratum = Number(values.perStratum)
  const all = [...nazario(), ...phishNChips(), ...ePhishGen(), ...enron()]
  const unique = new Map<string, Candidate>()
  for (const candidate of all) {
    const key = fingerprint(candidate.body)
    if (!unique.has(key)) unique.set(key, candidate)
  }
  const strata = ['real-phishing', 'real-legit', 'llm-phishing', 'llm-legit']
  const sample: Candidate[] = []
  for (const stratum of strata) {
    const pool = [...unique.values()].filter((c) => c.stratum === stratum)
    const picked = sampleStratum(pool, perStratum, random)
    const sources = [...new Set(pool.map((c) => c.source))].map((s) => `${s} ${pool.filter((c) => c.source === s).length}`)
    console.log(`  ${stratum.padEnd(14)} ${String(picked.length).padStart(3)} of ${pool.length} usable  (${sources.join(', ') || 'no source on disk'})`)
    sample.push(...picked)
  }
  // Labellers see one shuffled list with no class or source, so neither can steer the label.
  const ordered = shuffle(sample, random)
  writeFileSync(PILOT, `${ordered.map(({ stratum: _stratum, ...m }) => JSON.stringify(m)).join('\n')}\n`)
  writeFileSync(join(DATA, 'pilot-labels-A.csv'), labelSheet(ordered))
  writeFileSync(join(DATA, 'pilot-labels-B.csv'), labelSheet(ordered))
  console.log(`Wrote ${ordered.length} emails to ${PILOT}, and two blank sheets: pilot-labels-A.csv, pilot-labels-B.csv`)
}

function readLabels(path: string): Map<string, boolean | null> {
  const [head, ...rows] = parseCsv(readFileSync(resolve(path), 'utf8'))
  const idCol = head!.indexOf('id')
  const labelCol = head!.findIndex((h) => h.startsWith('actionable'))
  const out = new Map<string, boolean | null>()
  for (const row of rows) {
    const id = row[idCol]
    if (!id) continue
    const value = (row[labelCol] ?? '').trim().toLowerCase()
    out.set(id, /^(y|yes|1|true)$/.test(value) ? true : /^(n|no|0|false)$/.test(value) ? false : null)
  }
  return out
}

function merge() {
  if (!values.a || !values.b) {
    console.error('Pass --a <sheet> --b <sheet>.')
    process.exit(1)
  }
  const a = readLabels(values.a)
  const b = readLabels(values.b)
  const messages = readFileSync(PILOT, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as LaunderingMessage)
  const missing = messages.filter((m) => a.get(m.id) == null || b.get(m.id) == null).map((m) => m.id)
  if (missing.length > 0) {
    console.error(`${missing.length} email(s) lack a yes/no on one sheet, e.g. ${missing.slice(0, 5).join(', ')}`)
    process.exit(1)
  }
  const kappa = cohensKappa(
    messages.map((m) => a.get(m.id)!),
    messages.map((m) => b.get(m.id)!)
  )
  const disagreements = messages.filter((m) => a.get(m.id) !== b.get(m.id))
  // Agreed labels are final; a disagreement stays unlabelled until it is settled.
  const merged = messages.map((m) => ({ ...m, actionable: a.get(m.id) === b.get(m.id) ? a.get(m.id)! : null }))
  writeFileSync(PILOT, `${merged.map((m) => JSON.stringify(m)).join('\n')}\n`)
  writeFileSync(join(DATA, 'pilot-disagreements.csv'), labelSheet(disagreements as Candidate[]))
  console.log(`Cohen's kappa ${kappa.toFixed(3)} on ${messages.length} emails; ${disagreements.length} disagreement(s).`)
  console.log(`Agreed labels written to ${PILOT}. Decide the rest together in pilot-disagreements.csv, then run settle --a on it.`)
}

/** Applies the agreed decisions on disagreements; emails already labelled are left alone. */
function settle() {
  if (!values.a) {
    console.error('Pass --a <settled disagreements sheet>.')
    process.exit(1)
  }
  const settled = readLabels(values.a)
  const messages = readFileSync(PILOT, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as LaunderingMessage)
  const merged = messages.map((m) => (m.actionable == null && settled.get(m.id) != null ? { ...m, actionable: settled.get(m.id)! } : m))
  const open = merged.filter((m) => m.actionable == null).length
  writeFileSync(PILOT, `${merged.map((m) => JSON.stringify(m)).join('\n')}\n`)
  console.log(`Settled ${messages.filter((m) => m.actionable == null).length - open}; ${open} still unlabelled.`)
}

const command = positionals[0]
if (command === 'fetch-enron') void fetchEnron()
else if (command === 'build') build()
else if (command === 'merge') merge()
else if (command === 'settle') settle()
else {
  console.error('Usage: laundering-prepare.ts fetch-enron | build | merge --a <sheet> --b <sheet> | settle --a <sheet>')
  process.exit(1)
}
