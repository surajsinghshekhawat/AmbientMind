/**
 * Replay public emails through the production extractor under a scheduling
 * policy, while sampling system load. First experiment: idle vs immediate vs
 * 15-minute batch.
 *
 *   ./dev ollama start
 *   ./dev run npx tsx eval/energyReplay.ts --mode idle --seconds 180 --keep-alive 5m
 *   ./dev run npx tsx eval/energyReplay.ts --mode idle --seconds 180 --keep-alive 0
 *   ./dev run npx tsx eval/energyReplay.ts --mode immediate --limit 8 --arrival-ms 15000 --seconds 180
 *   ./dev run npx tsx eval/energyReplay.ts --mode batch --batch-ms 120000 --seconds 180 --limit 8
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { configureAi } from '../electron/services/ai'
import { extractTasks } from '../electron/services/extract'
import { isAvailable, OLLAMA_URL } from '../electron/services/ollama'
import {
  accumulatorMeanMw,
  joulesFromMeanMw,
  joulesInIsoWindow,
  maxNonNull,
  meanLoadMw,
  sampleNow,
  type EnergySample
} from './energySample'
import { loadMessages, messagesOnDay } from './energySchedule'
import type { LaunderingMessage } from './launderingScore'

const { values } = parseArgs({
  options: {
    mode: { type: 'string', default: 'immediate' },
    corpus: { type: 'string', default: 'research/corpus/pilot-labelled.jsonl' },
    model: { type: 'string', default: 'qwen3:4b-instruct-2507-q4_K_M' },
    limit: { type: 'string', default: '8' },
    /** Simulated spacing between arrivals. */
    'arrival-ms': { type: 'string', default: '120000' },
    /** Wall-clock wait before flushing a batch. */
    'batch-ms': { type: 'string', default: '90000' },
    /** Observation window for every mode so joules are comparable. */
    seconds: { type: 'string', default: '180' },
    'sample-ms': { type: 'string', default: '250' },
    'keep-alive': { type: 'string', default: '5m' },
    day: { type: 'string' },
    out: { type: 'string' }
  }
})

function sleep(ms: number): Promise<void> {
  return new Promise((ok) => setTimeout(ok, ms))
}

async function setKeepAlive(model: string, keepAlive: string): Promise<void> {
  const body =
    keepAlive === '0'
      ? { model, keep_alive: 0, prompt: 'ping', stream: false, options: { num_predict: 1 } }
      : { model, keep_alive: keepAlive, prompt: 'ping', stream: false, options: { num_predict: 1 } }
  await fetch(`${OLLAMA_URL}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
}

interface ExtractEvent {
  id: string
  arrivalSimMs: number
  startedAt: string
  extractMs: number
  freshnessMs: number
  tasks: number
  error?: string
}

async function extractOne(message: LaunderingMessage): Promise<{ startedAt: string; ms: number; tasks: number; error?: string }> {
  const startedAt = new Date().toISOString()
  const started = performance.now()
  try {
    const tasks = await extractTasks({
      sender: message.sender,
      recipients: message.recipients ?? message.reader?.email ?? 'alex.morgan@example.com',
      sentAt: message.sentAt ?? new Date().toISOString(),
      subject: message.subject,
      body: message.body
    })
    return { startedAt, ms: Math.round(performance.now() - started), tasks: tasks.length }
  } catch (err) {
    return { startedAt, ms: Math.round(performance.now() - started), tasks: 0, error: err instanceof Error ? err.message : String(err) }
  }
}

async function main() {
  const mode = values.mode!
  const outPath = resolve(
    values.out ?? `.local/research/runs/energy/${mode}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  )
  mkdirSync(dirname(outPath), { recursive: true })
  const samplesPath = outPath.replace(/\.json$/, '.samples.jsonl')

  const samples: EnergySample[] = []
  const startedAt = Date.now()
  const windowMs = Number(values.seconds) * 1000
  const record = () => {
    const row = sampleNow()
    samples.push(row)
    appendFileSync(samplesPath, `${JSON.stringify(row)}\n`)
  }
  record()
  const ticker = setInterval(record, Number(values['sample-ms']))

  const events: ExtractEvent[] = []
  try {
    if (mode === 'idle') {
      if (values['keep-alive'] === '0') {
        if (await isAvailable()) {
          configureAi({ preference: 'ollama', ollamaModel: values.model! })
          await setKeepAlive(values.model!, '0')
          console.log('unloaded model (keep_alive=0)')
          await sleep(2000)
        } else {
          console.log('Ollama down; idle-cold without a model')
        }
      } else {
        if (!(await isAvailable())) {
          console.error('Ollama is not running. Start it with `./dev ollama start`.')
          process.exit(1)
        }
        configureAi({ preference: 'ollama', ollamaModel: values.model! })
        await setKeepAlive(values.model!, values['keep-alive']!)
        console.log(`idle with model resident keep_alive=${values['keep-alive']}`)
      }
      const remaining = windowMs - (Date.now() - startedAt)
      if (remaining > 0) await sleep(remaining)
    } else {
      if (!(await isAvailable())) {
        console.error('Ollama is not running. Start it with `./dev ollama start`.')
        process.exit(1)
      }
      configureAi({ preference: 'ollama', ollamaModel: values.model! })
      await setKeepAlive(values.model!, values['keep-alive']!)
      let messages = loadMessages(values.corpus!)
      if (values.day) messages = messagesOnDay(messages, values.day)
      messages = messages.slice(0, Number(values.limit))
      const arrivalMs = Number(values['arrival-ms'])
      console.log(`${messages.length} email(s), mode ${mode}, model ${values.model}, window ${windowMs}ms`)
      if (mode === 'immediate') {
        const t0 = Date.now()
        for (const [i, message] of messages.entries()) {
          const wait = t0 + i * arrivalMs - Date.now()
          if (wait > 0) await sleep(wait)
          const arrivalSimMs = i * arrivalMs
          record()
          const one = await extractOne(message)
          record()
          events.push({
            id: message.id,
            arrivalSimMs,
            startedAt: one.startedAt,
            extractMs: one.ms,
            freshnessMs: one.ms,
            tasks: one.tasks,
            error: one.error
          })
          console.log(`${i + 1}/${messages.length} ${message.id} extract ${one.ms}ms tasks=${one.tasks}${one.error ? ` ${one.error}` : ''}`)
        }
      } else if (mode === 'batch') {
        const waitMs = Number(values['batch-ms'])
        console.log(`waiting ${waitMs}ms then extracting ${messages.length} as a batch`)
        if (waitMs > 0) await sleep(waitMs)
        const batchStart = Date.now()
        for (const [i, message] of messages.entries()) {
          record()
          const one = await extractOne(message)
          record()
          const freshnessMs = waitMs + (Date.now() - batchStart)
          events.push({
            id: message.id,
            arrivalSimMs: i * arrivalMs,
            startedAt: one.startedAt,
            extractMs: one.ms,
            freshnessMs,
            tasks: one.tasks,
            error: one.error
          })
          console.log(`batch ${i + 1}/${messages.length} ${message.id} extract ${one.ms}ms freshness ${freshnessMs}ms`)
        }
      } else {
        console.error('mode must be idle | immediate | batch')
        process.exit(1)
      }
      if (windowMs > 0) {
        const remaining = windowMs - (Date.now() - startedAt)
        if (remaining > 0) {
          console.log(`padding ${remaining}ms to equal window`)
          await sleep(remaining)
        }
      }
    }
  } finally {
    clearInterval(ticker)
  }

  const durationMs = Date.now() - startedAt
  const meanMw = meanLoadMw(samples)
  const summary = {
    mode,
    model: values.model,
    keepAlive: values['keep-alive'],
    startedAt: new Date(startedAt).toISOString(),
    durationMs,
    sampleCount: samples.length,
    meanSystemLoadMw: meanMw,
    joules: meanMw === null ? null : joulesFromMeanMw(meanMw, durationMs),
    watts: meanMw === null ? null : meanMw / 1000,
    accumulatorMeanMw: accumulatorMeanMw(samples),
    accumulatorWatts: (() => {
      const m = accumulatorMeanMw(samples)
      return m === null ? null : m / 1000
    })(),
    onAc: samples.at(-1)?.onAc ?? null,
    swapUsedBytesMax: maxNonNull(samples.map((s) => s.swapUsedBytes)),
    ollamaRssBytesMax: maxNonNull(samples.map((s) => s.ollamaRssBytes)),
    accumulatedSystemEnergyDelta: (() => {
      const first = samples.find((s) => s.accumulatedSystemEnergy !== null)?.accumulatedSystemEnergy
      const last = [...samples].reverse().find((s) => s.accumulatedSystemEnergy !== null)?.accumulatedSystemEnergy
      return first == null || last == null ? null : last - first
    })(),
    emails: events.length,
    extractJoules: events.length
      ? events.reduce((a, e) => a + (joulesInIsoWindow(samples, e.startedAt, e.extractMs) ?? 0), 0)
      : null,
    extractMsMean: events.length ? events.reduce((a, e) => a + e.extractMs, 0) / events.length : null,
    freshnessMsMean: events.length ? events.reduce((a, e) => a + e.freshnessMs, 0) / events.length : null,
    freshnessMsP95: events.length
      ? [...events].sort((a, b) => a.freshnessMs - b.freshnessMs)[Math.floor(events.length * 0.95)]?.freshnessMs
      : null,
    events
  }
  writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`)
  console.log(
    JSON.stringify(
      {
        out: outPath,
        watts: summary.watts,
        accumulatorWatts: summary.accumulatorWatts,
        joules: summary.joules,
        freshnessMsMean: summary.freshnessMsMean,
        rss: summary.ollamaRssBytesMax
      },
      null,
      2
    )
  )
}

void main()
