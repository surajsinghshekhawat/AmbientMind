import assert from 'node:assert/strict'
import { test } from 'node:test'
import { classifyAt, integrateWatts, midWindowWatts, phaseStats } from './energyAnalyze'
import type { EnergySample } from './energySample'

const t0 = Date.parse('2026-12-21T00:00:00.000Z')
const events = [{ startedAt: '2026-12-21T00:00:01.000Z', extractMs: 1000 }]

test('classify extract, tails, rest', () => {
  assert.equal(classifyAt(t0 + 1500, events), 'extract')
  assert.equal(classifyAt(t0 + 2000 + 5_000, events), 'tail15')
  assert.equal(classifyAt(t0 + 2000 + 20_000, events), 'tail60')
  assert.equal(classifyAt(t0 + 2000 + 70_000, events), 'rest')
  assert.equal(classifyAt(t0, []), 'rest')
})

test('integrate two 10 W samples 1 s apart is 10 J', () => {
  const r = integrateWatts([
    { atMs: t0, w: 10 },
    { atMs: t0 + 1000, w: 10 }
  ])
  assert.equal(r.meanW, 10)
  assert.equal(r.joules, 10)
})

test('phaseStats puts high watts in extract only', () => {
  const samples: EnergySample[] = [
    { at: '2026-12-21T00:00:00.000Z', systemLoadMw: 8000, accumulatedSystemEnergy: null, accumulatedSystemLoad: null, systemLoadAccumulatorCount: null, systemPowerInMw: null, accumulatedWallEnergy: null, onAc: false, batteryPct: null, swapUsedBytes: null, ollamaRssBytes: null },
    { at: '2026-12-21T00:00:01.200Z', systemLoadMw: 40000, accumulatedSystemEnergy: null, accumulatedSystemLoad: null, systemLoadAccumulatorCount: null, systemPowerInMw: null, accumulatedWallEnergy: null, onAc: false, batteryPct: null, swapUsedBytes: null, ollamaRssBytes: null },
    { at: '2026-12-21T00:00:10.000Z', systemLoadMw: 9000, accumulatedSystemEnergy: null, accumulatedSystemLoad: null, systemLoadAccumulatorCount: null, systemPowerInMw: null, accumulatedWallEnergy: null, onAc: false, batteryPct: null, swapUsedBytes: null, ollamaRssBytes: null }
  ]
  const stats = phaseStats(samples, events)
  const by = Object.fromEntries(stats.map((s) => [s.phase, s]))
  assert.equal(by.extract?.n, 1)
  assert.equal(by.extract?.meanW, 40)
  assert.equal(by.tail15?.n, 1)
  assert.equal(by.rest?.n, 1)
})

test('midWindowWatts drops the ends', () => {
  const samples: EnergySample[] = []
  for (let i = 0; i < 10; i++) {
    samples.push({
      at: new Date(t0 + i * 10_000).toISOString(),
      systemLoadMw: i === 0 || i === 9 ? 99_000 : 8_000,
      accumulatedSystemEnergy: null,
      accumulatedSystemLoad: null,
      systemLoadAccumulatorCount: null,
      systemPowerInMw: null,
      accumulatedWallEnergy: null,
      onAc: false,
      batteryPct: null,
      swapUsedBytes: null,
      ollamaRssBytes: null
    })
  }
  assert.equal(midWindowWatts(samples, 15_000, 15_000), 8)
})
