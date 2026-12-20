import assert from 'node:assert/strict'
import test from 'node:test'
import { oneOffBlock, ownCalendarNamed, ruleToEvent } from '../shared/calendarEvent'

// A Sunday, so "next Tuesday" is unambiguous in the assertions below.
const FROM = new Date('2026-09-13T10:00:00')

const TUITION = { title: 'Tuition', weekdays: [2, 4, 6], time: '17:00' }

test('weekdays become an RRULE Google understands', () => {
  const event = ruleToEvent(TUITION, { from: FROM, timeZone: 'Asia/Kolkata' })
  assert.ok(event)
  assert.deepEqual(event.recurrence, ['RRULE:FREQ=WEEKLY;BYDAY=TU,TH,SA'])
})

test('the first instance lands on a day the rule actually falls on', () => {
  const event = ruleToEvent(TUITION, { from: FROM, timeZone: 'Asia/Kolkata' })
  assert.ok(event)
  // Tuesday the 15th, not the Sunday we started from.
  assert.equal(event.start.dateTime, '2026-09-15T17:00:00')
})

test('times are sent as local wall-clock with a zone, never as an instant', () => {
  // This is what keeps "tuition at five" at five across DST and travel.
  const event = ruleToEvent(TUITION, { from: FROM, timeZone: 'Asia/Kolkata' })
  assert.ok(event)
  assert.equal(event.start.timeZone, 'Asia/Kolkata')
  assert.ok(!event.start.dateTime.endsWith('Z'), 'must not be a UTC instant')
})

test('a session block is a timed event without recurrence', () => {
  const start = new Date(2026, 11, 16, 10, 0, 0)
  const event = oneOffBlock('DBMS: Read the brief', start, 45, 'Asia/Kolkata')
  assert.equal(event.summary, 'DBMS: Read the brief')
  assert.equal(event.start.dateTime, '2026-12-16T10:00:00')
  assert.equal(event.end.dateTime, '2026-12-16T10:45:00')
  assert.equal(event.start.timeZone, 'Asia/Kolkata')
  assert.equal('recurrence' in event, false)
})

test('an event has a duration so it reads as a block', () => {
  const event = ruleToEvent(TUITION, { from: FROM, timeZone: 'Asia/Kolkata' })
  assert.ok(event)
  assert.equal(event.end.dateTime, '2026-09-15T17:30:00')
})

test('every day maps to all seven BYDAY codes', () => {
  const event = ruleToEvent(
    { title: 'Medicine', weekdays: [0, 1, 2, 3, 4, 5, 6], time: '09:00' },
    { from: FROM, timeZone: 'Asia/Kolkata' }
  )
  assert.ok(event)
  assert.deepEqual(event.recurrence, ['RRULE:FREQ=WEEKLY;BYDAY=SU,MO,TU,WE,TH,FR,SA'])
})

test('a rule with no weekdays produces no event', () => {
  assert.equal(
    ruleToEvent({ title: 'Nothing', weekdays: [], time: '09:00' }, {
      from: FROM,
      timeZone: 'Asia/Kolkata'
    }),
    null
  )
})

test("only the account's own calendar by that name is used", () => {
  const me = { id: 'me@example.com', primary: true, summary: 'me@example.com' }
  const theirs = { id: 'c1@group.calendar.google.com', summary: 'AmbientMind', dataOwner: 'someone@example.com' }
  const mine = { id: 'c2@group.calendar.google.com', summary: 'AmbientMind', dataOwner: 'me@example.com' }
  assert.equal(ownCalendarNamed([me, theirs], 'AmbientMind'), undefined)
  assert.equal(ownCalendarNamed([me, theirs, mine], 'AmbientMind')?.id, mine.id)
})
