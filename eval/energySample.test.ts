import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  accumulatorMeanMw,
  joulesFromMeanMw,
  joulesInIsoWindow,
  parseIoreg,
  parseOllamaRssKb,
  parseRssKb,
  parseSwap,
  type EnergySample
} from './energySample'

const DUMP = `"ExternalConnected" = Yes
"CurrentCapacity" = 80
"PowerTelemetryData" = {"SystemEnergyConsumed"=11445,"SystemLoad"=41205,"AccumulatedSystemEnergyConsumed"=1337,"AccumulatedSystemLoad"=2000000,"SystemLoadAccumulatorCount"=100,"SystemPowerIn"=41205,"AccumulatedWallEnergyEstimate"=9}`

test('ioreg parser reads system load on AC', () => {
  const row = parseIoreg(DUMP)
  assert.equal(row.systemLoadMw, 41205)
  assert.equal(row.accumulatedSystemEnergy, 1337)
  assert.equal(row.accumulatedSystemLoad, 2_000_000)
  assert.equal(row.systemLoadAccumulatorCount, 100)
  assert.equal(row.systemPowerInMw, 41205)
  assert.equal(row.onAc, true)
  assert.equal(row.batteryPct, 80)
})

test('swap and rss parsers', () => {
  assert.equal(parseSwap('total = 0.00M  used = 1.50G  free = 0.00M'), Math.round(1.5 * 1024 ** 3))
  assert.equal(parseRssKb('ollama\t204800\n'), 204800)
  assert.equal(
    parseOllamaRssKb(
      'RSS ARGS\n 204800 /Users/me/AmbientMind/.local/ollama/bin/ollama serve\n1024000 /Users/me/.local/ollama/runners/ollama runner --model qwen\n  1234 grep ollama\n'
    ),
    204800 + 1024000
  )
  assert.equal(parseOllamaRssKb('/Users/singhsh\t99\n'), null)
})

test('mean milliwatts integrate to joules', () => {
  assert.equal(joulesFromMeanMw(10_000, 2000), 20)
  assert.equal(
    joulesInIsoWindow(
      [
        sample({ at: '2026-12-20T00:00:00.000Z', systemLoadMw: 10_000 }),
        sample({ at: '2026-12-20T00:00:00.400Z', systemLoadMw: 10_000 })
      ],
      '2026-12-20T00:00:00.000Z',
      800
    ),
    8
  )
})

function sample(partial: Partial<EnergySample> & { at: string }): EnergySample {
  return {
    systemLoadMw: null,
    accumulatedSystemEnergy: null,
    accumulatedSystemLoad: null,
    systemLoadAccumulatorCount: null,
    systemPowerInMw: null,
    accumulatedWallEnergy: null,
    onAc: true,
    batteryPct: null,
    swapUsedBytes: null,
    ollamaRssBytes: null,
    ...partial
  }
}

test('accumulator mean is delta load over delta count', () => {
  assert.equal(
    accumulatorMeanMw([
      sample({ at: 'a', accumulatedSystemLoad: 1_000_000, systemLoadAccumulatorCount: 50 }),
      sample({ at: 'b', accumulatedSystemLoad: 3_000_000, systemLoadAccumulatorCount: 150 })
    ]),
    20_000
  )
})
