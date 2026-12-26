import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  asLaunderingMessage,
  freshnessForDay,
  parseSentAt,
  reconstructJoulesPerDay
} from './energySchedule'
import type { LaunderingMessage } from './launderingScore'

test('parseSentAt reads ISO and RFC2822', () => {
  assert.equal(parseSentAt('2001-10-26T14:00:00Z')?.toISOString(), '2001-10-26T14:00:00.000Z')
  const rfc = parseSentAt('Fri, 26 Oct 2001 14:00:00 +0000')
  assert.equal(rfc?.toISOString(), '2001-10-26T14:00:00.000Z')
})

test('hf inbox maps onto LaunderingMessage', () => {
  const m = asLaunderingMessage({
    message_id: '<x>',
    from: 'a@enron.com',
    to: ['b@enron.com', ''],
    date: '2001-10-26T14:00:00Z',
    subject: 'hi',
    body: 'please review'
  })
  assert.equal(m.id, '<x>')
  assert.equal(m.sender, 'a@enron.com')
  assert.equal(m.recipients, 'b@enron.com')
  assert.equal(m.sentAt, '2001-10-26T14:00:00Z')
})

function mail(id: string, sentAt: string): LaunderingMessage {
  return { id, source: 'enron', kind: 'legit', sender: 'a@e', subject: id, body: 'x', sentAt }
}

test('immediate freshness is just extract time', () => {
  const rows = freshnessForDay(
    [mail('a', '2001-10-26T00:00:00Z'), mail('b', '2001-10-26T12:00:00Z')],
    'immediate',
    { extractMs: 800 }
  )
  assert.equal(rows.freshnessMsMean, 800)
  assert.equal(rows.freshnessMsMax, 800)
})

test('15-minute clock batch holds the first two and flushes the third next hour', () => {
  const rows = freshnessForDay(
    [
      mail('a', '2001-10-26T00:00:00Z'),
      mail('b', '2001-10-26T00:01:00Z'),
      mail('c', '2001-10-26T00:20:00Z')
    ],
    'batch',
    { batchMs: 15 * 60_000, extractMs: 800 }
  )
  assert.equal(rows.rows[0]?.freshnessMs, 15 * 60_000 + 800)
  assert.equal(rows.rows[1]?.freshnessMs, 14 * 60_000 + 800)
  assert.equal(rows.rows[2]?.freshnessMs, 10 * 60_000 + 800)
})

test('J/day is idle watts over 24h plus extract joules, not compressed-wall joules', () => {
  const day = reconstructJoulesPerDay({ idleDeltaWatts: 0.7, extractJoules: 160, emails: 32 })
  assert.equal(Math.round(day.idleJoules), 60480)
  assert.equal(Math.round(day.joulesPerDay), 60640)
})
