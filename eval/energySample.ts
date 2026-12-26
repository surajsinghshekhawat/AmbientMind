/**
 * Sudo-free laptop samples for the ambient-energy study.
 * On AC, AppleSmartBattery.PowerTelemetryData.SystemLoad is milliwatts of
 * system load. Gross energy is that load integrated over the sample window.
 */
import { execFileSync } from 'node:child_process'

export interface EnergySample {
  at: string
  /** Milliwatts. Often frozen for 10–60 s; prefer accumulatorMeanMw over a window. */
  systemLoadMw: number | null
  /** Opaque accumulator; deltas are only compared within one session. */
  accumulatedSystemEnergy: number | null
  accumulatedSystemLoad: number | null
  systemLoadAccumulatorCount: number | null
  systemPowerInMw: number | null
  accumulatedWallEnergy: number | null
  onAc: boolean | null
  batteryPct: number | null
  swapUsedBytes: number | null
  ollamaRssBytes: number | null
}

export function parseIoreg(
  dump: string
): Pick<
  EnergySample,
  | 'systemLoadMw'
  | 'accumulatedSystemEnergy'
  | 'accumulatedSystemLoad'
  | 'systemLoadAccumulatorCount'
  | 'systemPowerInMw'
  | 'accumulatedWallEnergy'
  | 'onAc'
  | 'batteryPct'
> {
  const onAcMatch = /"ExternalConnected" = (Yes|No)/.exec(dump)
  const onAc = onAcMatch ? onAcMatch[1] === 'Yes' : null
  const batteryPct = numberAfter(dump, 'CurrentCapacity') ?? numberAfter(dump, 'StateOfCharge')
  return {
    systemLoadMw: numberAfter(dump, 'SystemLoad'),
    accumulatedSystemEnergy: numberAfter(dump, 'AccumulatedSystemEnergyConsumed'),
    accumulatedSystemLoad: numberAfter(dump, 'AccumulatedSystemLoad'),
    systemLoadAccumulatorCount: numberAfter(dump, 'SystemLoadAccumulatorCount'),
    systemPowerInMw: numberAfter(dump, 'SystemPowerIn'),
    accumulatedWallEnergy: numberAfter(dump, 'AccumulatedWallEnergyEstimate'),
    onAc,
    batteryPct
  }
}

function numberAfter(text: string, key: string): number | null {
  const match = new RegExp(`"${key}"\\s*=\\s*([0-9]+)`).exec(text)
  if (!match) return null
  const value = Number(match[1])
  return Number.isFinite(value) ? value : null
}

export function parseSwap(text: string): number | null {
  const match = /used = ([0-9]+(?:\.[0-9]+)?)([KMGT])/.exec(text)
  if (!match) return null
  const n = Number(match[1])
  const mul = { K: 1024, M: 1024 ** 2, G: 1024 ** 3, T: 1024 ** 4 }[match[2]!] ?? 1
  return Math.round(n * mul)
}

/**
 * Sum RSS (kB) of every `ollama` process from `ps -axo rss,args`.
 * `comm` is 16 chars on Darwin and drops the word "ollama" from a long path.
 */
export function parseOllamaRssKb(ps: string): number | null {
  let total = 0
  let found = false
  for (const raw of ps.split('\n')) {
    const line = raw.trim()
    if (!line || /^rss\b/i.test(line)) continue
    if (!/ollama/i.test(line)) continue
    if (/\bgrep\b/.test(line)) continue
    const rss = Number(line.split(/\s+/)[0])
    if (!Number.isFinite(rss) || rss < 0) continue
    total += rss
    found = true
  }
  return found ? total : null
}

/** @deprecated use parseOllamaRssKb; kept for the first-run test shape. */
export function parseRssKb(ps: string): number | null {
  if (/^\s*\d+\s+\S/.test(ps.trim())) return parseOllamaRssKb(ps)
  const line = ps.trim().split('\n').find((row) => /ollama/i.test(row) && !row.includes('grep'))
  if (!line) return null
  const rss = Number(line.trim().split(/\s+/)[1])
  return Number.isFinite(rss) ? rss : null
}

function run(bin: string, args: string[]): string {
  try {
    return execFileSync(bin, args, { encoding: 'utf8', timeout: 4000 })
  } catch {
    return ''
  }
}

export function sampleNow(): EnergySample {
  const ioreg = run('ioreg', ['-n', 'AppleSmartBattery', '-r'])
  const parsed = parseIoreg(ioreg)
  const swap = parseSwap(run('sysctl', ['-n', 'vm.swapusage']))
  const rssKb = parseOllamaRssKb(run('/bin/ps', ['-axo', 'rss,args']))
  return {
    at: new Date().toISOString(),
    ...parsed,
    swapUsedBytes: swap,
    ollamaRssBytes: rssKb === null ? null : rssKb * 1024
  }
}

export function meanLoadMw(samples: EnergySample[]): number | null {
  const loads = samples.map((s) => s.systemLoadMw).filter((n): n is number => n !== null)
  if (loads.length === 0) return null
  return loads.reduce((a, b) => a + b, 0) / loads.length
}

/**
 * SMC samples SystemLoad internally (~3 Hz) and exposes the sum and count
 * about every 15–20 s. mean = ΔAccumulatedSystemLoad / Δcount, in milliwatts.
 */
export function accumulatorMeanMw(samples: EnergySample[]): number | null {
  const rows = samples.filter(
    (s) => s.accumulatedSystemLoad !== null && s.systemLoadAccumulatorCount !== null
  )
  if (rows.length < 2) return null
  const first = rows[0]!
  const last = rows.at(-1)!
  const dLoad = last.accumulatedSystemLoad! - first.accumulatedSystemLoad!
  const dCount = last.systemLoadAccumulatorCount! - first.systemLoadAccumulatorCount!
  if (dCount <= 0) return null
  return dLoad / dCount
}

/** Joules from mean milliwatts over durationMs. */
export function joulesFromMeanMw(meanMw: number, durationMs: number): number {
  return (meanMw / 1000) * (durationMs / 1000)
}

export function maxNonNull(values: Array<number | null | undefined>): number | null {
  const nums = values.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
  return nums.length === 0 ? null : Math.max(...nums)
}

/** Mean SystemLoad over samples whose `at` falls in [startIso, startIso+durationMs]. */
export function joulesInIsoWindow(samples: EnergySample[], startIso: string, durationMs: number): number | null {
  if (durationMs <= 0) return 0
  const start = Date.parse(startIso)
  const end = start + durationMs
  const loads = samples
    .filter((s) => {
      const t = Date.parse(s.at)
      return Number.isFinite(t) && t >= start && t <= end && s.systemLoadMw !== null
    })
    .map((s) => s.systemLoadMw!)
  if (loads.length === 0) return null
  const meanMw = loads.reduce((a, b) => a + b, 0) / loads.length
  return joulesFromMeanMw(meanMw, durationMs)
}
