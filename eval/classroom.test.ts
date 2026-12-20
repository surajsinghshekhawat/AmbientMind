import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CLASSROOM_SCOPES,
  classroomDeadline,
  isClassroomMail,
  parseClassroomMail,
  taskFromCoursework
} from '../shared/classroom'

test('Classroom scopes are read-only and never include Drive', () => {
  for (const scope of CLASSROOM_SCOPES) {
    assert.match(scope, /classroom\./)
    assert.doesNotMatch(scope, /drive/)
    assert.match(scope, /readonly/)
  }
})

test('coursework with a due date becomes a task in code; submitted work does not', () => {
  const course = { id: 'c1', name: 'DBMS' }
  const work = {
    id: 'w1',
    title: 'Lab 3',
    state: 'PUBLISHED',
    alternateLink: 'https://classroom.google.com/c/c1/a/w1',
    dueDate: { year: 2026, month: 12, day: 20 },
    dueTime: { hours: 17, minutes: 0 }
  }
  const mapped = taskFromCoursework(course, work)
  assert.equal(mapped?.title, 'DBMS: Lab 3')
  assert.equal(mapped?.sourceId, 'c1:w1')
  assert.equal(new Date(mapped!.deadline).getDate(), 20)
  assert.equal(taskFromCoursework(course, { ...work, dueDate: undefined }), null)
  assert.equal(taskFromCoursework(course, work, { state: 'TURNED_IN' }), null)
  assert.equal(taskFromCoursework(course, { ...work, state: 'DRAFT' }), null)
})

test('classroom deadline uses the local calendar day', () => {
  const iso = classroomDeadline({ year: 2026, month: 12, day: 20 }, { hours: 17, minutes: 0 })
  const date = new Date(iso)
  assert.equal(date.getFullYear(), 2026)
  assert.equal(date.getMonth(), 11)
  assert.equal(date.getDate(), 20)
  assert.equal(date.getHours(), 17)
})

test('Classroom notification mail is recognised and parsed without a model', () => {
  assert.equal(
    isClassroomMail({ sender: 'DBMS <comments-noreply@classroom.google.com>', subject: 'New assignment: Lab 3' }),
    true
  )
  assert.equal(isClassroomMail({ sender: 'Priya <priya@college.edu>', subject: 'Lab 3' }), false)
  const parsed = parseClassroomMail({
    sender: 'DBMS <noreply@classroom.google.com>',
    subject: 'New assignment: Lab 3',
    body: 'Due Friday. Open Classroom to view.'
  })
  assert.equal(parsed?.title, 'DBMS: Lab 3')
  assert.ok(parsed?.dueHint)
})
