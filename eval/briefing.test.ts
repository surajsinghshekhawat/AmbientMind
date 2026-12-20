import assert from 'node:assert/strict'
import test from 'node:test'
import { buildBriefing, formatBriefing, parseBriefingQuery } from '../shared/briefing'
import type { Task } from '../shared/types'

const NOW = Date.parse('2026-12-19T10:00:00')

function task(partial: Partial<Task> & Pick<Task, 'title'>): Task {
  return {
    id: partial.id ?? partial.title,
    deadline: partial.deadline ?? null,
    priority: 'medium',
    source: 'manual',
    sourceId: null,
    people: [],
    rawContext: null,
    confidence: 1,
    status: partial.status ?? 'pending',
    createdAt: partial.createdAt ?? new Date(NOW).toISOString(),
    completedAt: null,
    snoozedUntil: null,
    sourceUrl: null,
    evidence: null,
    ...partial
  }
}

test('briefing names due today, new suggestions, and one clash, in study-mode tone', () => {
  const briefing = buildBriefing(
    [
      task({ title: 'DBMS assignment', deadline: new Date(2026, 11, 19, 17, 0).toISOString() }),
      task({
        title: 'Reply to tutor',
        status: 'suggested',
        createdAt: new Date(NOW).toISOString()
      }),
      task({ title: 'Gym', deadline: new Date(2026, 11, 19, 17, 15).toISOString() })
    ],
    NOW
  )
  assert.match(briefing.dateLabel, /19/)
  assert.deepEqual(
    briefing.dueToday.map((line) => line.title),
    ['DBMS assignment', 'Gym']
  )
  assert.equal(briefing.suggestions[0]?.title, 'Reply to tutor')
  assert.ok(briefing.clash)
  assert.match(briefing.close, /won't complete the work/i)
  assert.match(formatBriefing(briefing), /Due today/)
})

test('brief me and what’s due today are briefing asks', () => {
  assert.equal(parseBriefingQuery('brief me'), true)
  assert.equal(parseBriefingQuery("what's due today"), true)
  assert.equal(parseBriefingQuery('add buy milk'), false)
})
