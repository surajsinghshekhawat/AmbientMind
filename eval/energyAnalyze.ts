/**
 * Split an energy run into extract / tail / rest using event timestamps.
 * Whole-file mean watts is what made run 2 unusable.
 *
 *   ./dev run npx tsx eval/energyAnalyze.ts --in .local/research/runs/energy/STAMP-A1.json
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type { EnergySample } from './energySample'

export type Phase = 'extract' | 'tail15' | 'tail60' | 'rest'

export interface AnalyzeEvent {
  startedAt: string
  extractMs: number
}

export interface PhaseStats {
  phase: Phase
  n: number
  meanW: number | null
  joules: number | null
  firstW: number | null
  lastW: number | null
}

export function classifyAt(atMs: number, events: AnalyzeEvent[]): Phase {
  if (events.length === 0) return 'rest'
  let lastEnd = 0
  for (const e of events) {
    const start = Date.parse(e.startedAt)
    const end = start + e.extractMs
    if (atMs >= start && atMs <= end) return 'extract'
    if (end > lastEnd) lastEnd = end
  }
  const dt = atMs - lastEnd
  if (dt < 0) return 'rest'
  if (dt <= 15_000) return 'tail15'
  if (dt <= 60_000) return 'tail60'
  return 'rest'
}

function watts(s: EnergySample): number | null {
  return s.systemLoadMw === null ? null : s.systemLoadMw / 1000
}

export function integrateWatts(rows: Array<{ atMs: number; w: number }>): { meanW: number | null; joules: number | null } {
  const ok = rows.filter((r) => Number.isFinite(r.w))
  if (ok.length === 0) return { meanW: null, joules: null }
  const meanW = ok.reduce((a, r) => a + r.w, 0) / ok.length
  if (ok.length === 1) return { meanW, joules: null }
  let joules = 0
  for (let i = 1; i < ok.length; i++) {
    const dt = (ok[i]!.atMs - ok[i - 1]!.atMs) / 1000
    if (dt <= 0 || dt > 5) continue
    joules += ((ok[i]!.w + ok[i - 1]!.w) / 2) * dt
  }
  return { meanW, joules }
}

export function phaseStats(samples: EnergySample[], events: AnalyzeEvent[]): PhaseStats[] {
  const buckets: Record<Phase, Array<{ atMs: number; w: number }>> = {
    extract: [],
    tail15: [],
    tail60: [],
    rest: []
  }
  for (const s of samples) {
    const w = watts(s)
    if (w === null) continue
    const atMs = Date.parse(s.at)
    buckets[classifyAt(atMs, events)].push({ atMs, w })
  }
  return (['extract', 'tail15', 'tail60', 'rest'] as Phase[]).map((phase) => {
    const rows = buckets[phase]
    const integ = integrateWatts(rows)
    return {
      phase,
      n: rows.length,
      meanW: integ.meanW,
      joules: integ.joules,
      firstW: rows[0]?.w ?? null,
      lastW: rows.at(-1)?.w ?? null
    }
  })
}

export function midWindowWatts(samples: EnergySample[], dropFirstMs = 20_000, dropLastMs = 5_000): number | null {
  if (samples.length === 0) return null
  const t0 = Date.parse(samples[0]!.at)
  const t1 = Date.parse(samples.at(-1)!.at)
  const loads = samples
    .map((s) => {
      const t = Date.parse(s.at)
      if (t < t0 + dropFirstMs || t > t1 - dropLastMs) return null
      return watts(s)
    })
    .filter((n): n is number => n !== null)
  if (loads.length === 0) return null
  return loads.reduce((a, b) => a + b, 0) / loads.length
}

function loadRun(path: string): { samples: EnergySample[]; events: AnalyzeEvent[]; summary: Record<string, unknown> } {
  const summary = JSON.parse(readFileSync(resolve(path), 'utf8')) as Record<string, unknown>
  const samplesPath = path.replace(/\.json$/, '.samples.jsonl')
  const samples = readFileSync(resolve(samplesPath), 'utf8')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as EnergySample)
  const events = Array.isArray(summary.events) ? (summary.events as AnalyzeEvent[]) : []
  return { samples, events, summary }
}

const isMain = /energyAnalyze\.ts$/.test(process.argv[1] ?? '')
if (isMain) {
  const { values, positionals } = parseArgs({
    options: { in: { type: 'string', multiple: true } },
    allowPositionals: true
  })
  const files = [...(values.in ?? []), ...positionals.filter((a) => a.endsWith('.json'))]
  for (const file of files) {
    const { samples, events, summary } = loadRun(file)
    const phases = phaseStats(samples, events)
    const mid = midWindowWatts(samples)
    console.log(
      JSON.stringify(
        {
          file,
          mode: summary.mode,
          watts: summary.watts,
          midWindowW: mid,
          emails: summary.emails,
          rssMB: typeof summary.ollamaRssBytesMax === 'number' ? summary.ollamaRssBytesMax / 1024 / 1024 : null,
          onAc: summary.onAc,
          phases
        },
        null,
        2
      )
    )
  }
}
