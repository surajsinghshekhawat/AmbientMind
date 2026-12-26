/**
 * Freshness Pareto for one mailbox day. No model. Reconstruct J/day from
 * measured idle delta watts and per-extract joules when those exist.
 *
 *   ./dev run npx tsx eval/energyFreshness.ts --day 2001-10-26 \
 *     --corpus research/corpus/raw/enron/hf-inbox-candidates.jsonl
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { freshnessForDay, loadMessages, messagesOnDay, reconstructJoulesPerDay } from './energySchedule'

const { values } = parseArgs({
  options: {
    corpus: { type: 'string', default: 'research/corpus/raw/enron/hf-inbox-candidates.jsonl' },
    day: { type: 'string', default: '2001-10-26' },
    'extract-ms': { type: 'string', default: '800' },
    'idle-delta-w': { type: 'string' },
    'extract-j': { type: 'string' },
    out: { type: 'string' }
  }
})

const day = values.day!
const extractMs = Number(values['extract-ms'])
const messages = messagesOnDay(loadMessages(values.corpus!), day)
if (messages.length === 0) {
  console.error(`no dated messages on ${day} in ${values.corpus}`)
  process.exit(1)
}

const policies = [
  freshnessForDay(messages, 'immediate', { extractMs }),
  ...[5, 15, 30, 60].map((min) => freshnessForDay(messages, 'batch', { batchMs: min * 60_000, extractMs })),
  freshnessForDay(messages, 'end-of-day', { extractMs })
]

const idleDeltaWatts = values['idle-delta-w'] === undefined ? null : Number(values['idle-delta-w'])
const extractJ = values['extract-j'] === undefined ? null : Number(values['extract-j'])
const energy =
  idleDeltaWatts === null
    ? null
    : reconstructJoulesPerDay({
        idleDeltaWatts,
        extractJoules: extractJ ?? 0,
        emails: messages.length
      })

const outPath = resolve(values.out ?? `.local/research/runs/energy/freshness-${day}.json`)
mkdirSync(dirname(outPath), { recursive: true })
const report = {
  day,
  corpus: values.corpus,
  emails: messages.length,
  first: messages[0]?.sentAt ?? null,
  last: messages.at(-1)?.sentAt ?? null,
  extractMs,
  policies: policies.map(({ rows, ...rest }) => rest),
  energy,
  note:
    'Freshness is mailbox time to flush + extractMs. J/day is idle_delta_W × 86400 + extract joules, not a compressed live replay.'
}
writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`)
console.log(JSON.stringify({ out: outPath, emails: messages.length, policies: report.policies, energy }, null, 2))
