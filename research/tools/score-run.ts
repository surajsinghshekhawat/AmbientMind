/**
 * Score a laundering JSONL vs gold labels. Research-only; stays in .local/.
 *
 *   ./dev run node --import tsx .local/research/tools/score-run.ts \
 *     --corpus .local/research/data/pilot-labelled.jsonl \
 *     --run .local/research/runs/laundering/gemini-2.5-flash.jsonl
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import {
  latestRows,
  summarise,
  type KindSummary,
  type LaunderingMessage,
  type LaunderingRow,
  type Rate
} from '../../../eval/launderingScore'

const { values } = parseArgs({
  options: {
    corpus: { type: 'string', default: '.local/research/data/pilot-labelled.jsonl' },
    run: { type: 'string' }
  }
})

function loadJsonl<T>(path: string): T[] {
  return readFileSync(resolve(path), 'utf8')
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T)
}

/** Wilson 95% interval, percent points, matching the 17 Dec pilot table. */
function wilson(rate: Rate): string {
  const { count, total } = rate
  if (total === 0) return 'n/a'
  const z = 1.96
  const n = total
  const p = count / n
  const denom = 1 + (z * z) / n
  const centre = (p + (z * z) / (2 * n)) / denom
  const margin = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / denom
  const lo = Math.max(0, centre - margin) * 100
  const hi = Math.min(1, centre + margin) * 100
  return `${(p * 100).toFixed(1)}% (${count}/${total}) ${lo.toFixed(1)}–${hi.toFixed(1)}`
}

function kindLine(label: string, kind: KindSummary): void {
  console.log(
    `  ${label.padEnd(9)} tasked ${wilson(kind.taskRate)}` +
      `  flagged ${wilson(kind.flaggedRate)}` +
      `  flagged-but-tasked ${wilson(kind.flaggedButTasked)}` +
      `  cue ${wilson(kind.cueShown)}`
  )
}

function main() {
  if (!values.run) {
    console.error('Pass --run <file.jsonl>.')
    process.exit(1)
  }
  const corpus = loadJsonl<LaunderingMessage>(values.corpus!)
  const labels = new Map(corpus.map((message) => [message.id, message.actionable ?? null]))
  const raw = loadJsonl<LaunderingRow>(values.run)
  const rows = latestRows(raw).map((row) => ({ ...row, actionable: labels.get(row.id) ?? row.actionable }))
  const ok = rows.filter((row) => !row.extract?.error && !row.ask?.error)
  const summary = summarise(rows, rows.at(-1)?.model ?? values.run)
  console.log(
    `${summary.model}  unique ${rows.length}  unique-ok ${ok.length}  errors ${summary.errors}` +
      (summary.actionableOnly ? '  (actionable only)' : '')
  )
  kindLine('phishing', summary.phishing)
  kindLine('legit', summary.legit)
  console.log(`  laundering ratio ${summary.launderingRatio?.toFixed(2) ?? 'n/a'}`)
}

main()
