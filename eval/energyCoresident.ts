/**
 * Load 4B, sample, load 8B beside it, sample, unload both.
 *
 *   ./dev ollama start
 *   ./dev run npx tsx eval/energyCoresident.ts --seconds 20
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { OLLAMA_URL, isAvailable } from '../electron/services/ollama'
import { maxNonNull, meanLoadMw, sampleNow, type EnergySample } from './energySample'

const { values } = parseArgs({
  options: {
    small: { type: 'string', default: 'qwen3:4b-instruct-2507-q4_K_M' },
    large: { type: 'string', default: 'qwen3:8b' },
    seconds: { type: 'string', default: '20' },
    'sample-ms': { type: 'string', default: '250' },
    out: { type: 'string' }
  }
})

function sleep(ms: number): Promise<void> {
  return new Promise((ok) => setTimeout(ok, ms))
}

async function ping(model: string, keepAlive: string | number): Promise<void> {
  const res = await fetch(`${OLLAMA_URL}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, keep_alive: keepAlive, prompt: 'ping', stream: false, options: { num_predict: 1 } })
  })
  if (!res.ok) throw new Error(`ping ${model} ${res.status} ${await res.text()}`)
}

async function sampleFor(seconds: number, sampleMs: number, path: string): Promise<EnergySample[]> {
  const samples: EnergySample[] = []
  const deadline = Date.now() + seconds * 1000
  const tick = () => {
    const row = sampleNow()
    samples.push(row)
    appendFileSync(path, `${JSON.stringify(row)}\n`)
  }
  tick()
  while (Date.now() < deadline) {
    await sleep(sampleMs)
    tick()
  }
  return samples
}

function peak(samples: EnergySample[]) {
  return {
    watts: (meanLoadMw(samples) ?? 0) / 1000,
    rssBytesMax: maxNonNull(samples.map((s) => s.ollamaRssBytes)),
    swapBytesMax: maxNonNull(samples.map((s) => s.swapUsedBytes)),
    onAc: samples.at(-1)?.onAc ?? null
  }
}

async function main() {
  if (!(await isAvailable())) {
    console.error('Ollama is not running. Start it with `./dev ollama start`.')
    process.exit(1)
  }
  const outPath = resolve(values.out ?? `.local/research/runs/energy/coresident-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  mkdirSync(dirname(outPath), { recursive: true })
  const samplesPath = outPath.replace(/\.json$/, '.samples.jsonl')
  const seconds = Number(values.seconds)
  const sampleMs = Number(values['sample-ms'])

  console.log(`loading ${values.small}`)
  await ping(values.small!, '5m')
  const small = await sampleFor(seconds, sampleMs, samplesPath)
  console.log(`loading ${values.large} beside it`)
  await ping(values.large!, '5m')
  const both = await sampleFor(seconds, sampleMs, samplesPath)
  await ping(values.small!, 0)
  await ping(values.large!, 0)

  const summary = {
    smallModel: values.small,
    largeModel: values.large,
    small: peak(small),
    both: peak(both),
    rssDeltaBytes:
      (peak(both).rssBytesMax ?? 0) - (peak(small).rssBytesMax ?? 0),
    swapDeltaBytes:
      (peak(both).swapBytesMax ?? 0) - (peak(small).swapBytesMax ?? 0)
  }
  writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`)
  console.log(JSON.stringify({ out: outPath, ...summary }, null, 2))
}

void main()
