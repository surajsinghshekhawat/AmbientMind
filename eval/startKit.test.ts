import assert from 'node:assert/strict'
import { join } from 'node:path'
import { test } from 'node:test'
import { fallbackKit, gmailComposeUrl, parseKitQuery, pathInside, studySafe, uniquePath } from '../shared/startKit'
import { buildConstraintPrompt, buildKitPrompt, buildPlanPrompt, buildTruthPrompt } from '../prompts/session'

test('help me start is a start-kit ask', () => {
  assert.deepEqual(parseKitQuery('help me start'), { target: '' })
  assert.deepEqual(parseKitQuery('start kit for DBMS'), { target: 'DBMS' })
  assert.equal(parseKitQuery('help me with DBMS'), null)
})

test('a colliding name gets a suffix instead of overwriting', () => {
  const folder = join('/work')
  const existing = new Set([join(folder, 'checklist.md')])
  const first = uniquePath(folder, 'checklist.md', (path) => existing.has(path))
  assert.equal(first, join(folder, 'checklist-2.md'))
  existing.add(first)
  assert.equal(uniquePath(folder, 'checklist.md', (path) => existing.has(path)), join(folder, 'checklist-3.md'))
  assert.equal(uniquePath(folder, 'outline.md', () => false), join(folder, 'outline.md'))
})

test('new files stay inside the session folder', () => {
  assert.equal(pathInside('/work/dbms', '/work/dbms/outline.md'), true)
  assert.equal(pathInside('/work/dbms', '/work/dbms'), false)
  assert.equal(pathInside('/work/dbms', '/etc/passwd'), false)
  assert.equal(pathInside('/work/dbms', '/work/dbms-other/x.md'), false)
})

test('study-mode rails refuse a finished solution', () => {
  assert.equal(studySafe('Here is the complete solution:\n\nfunction answer() { return 42 }', 'skeleton'), false)
  assert.equal(studySafe('- [ ] Read the brief\n- [ ] Outline', 'checklist'), true)
  assert.equal(studySafe('# Outline\n\n1. Intro\n2. Draft', 'outline'), true)
  assert.equal(studySafe('# Starter\n\nfunction solve() { return 1 }', 'skeleton'), false)
  assert.equal(studySafe('# Starter\n\n- TODO: name the entities', 'skeleton'), true)
})

test('the fallback kit is headings, checklists and TODOs', () => {
  const files = fallbackKit({
    title: 'DBMS assignment',
    deadline: null,
    truth: ['Due Friday 5pm'],
    includeSkeleton: true
  })
  const kinds = files.map((file) => file.kind)
  assert.deepEqual(kinds, ['checklist', 'outline', 'skeleton'])
  for (const file of files) assert.equal(studySafe(file.content, file.kind), true)
  assert.match(files.find((file) => file.kind === 'skeleton')?.content ?? '', /\bTODO\b/)
  assert.match(files[0]?.content ?? '', /Study mode/)
})

test('kit, truth and plan prompts forbid graded answers', () => {
  const kit = buildKitPrompt({ title: 'DBMS', deadline: null, truth: '', includeSkeleton: true })
  const plan = buildPlanPrompt({ title: 'DBMS', deadline: null, truth: '' })
  const truth = buildTruthPrompt({ title: 'DBMS', deadline: null, sources: [] })
  for (const system of [kit.system, plan.system, truth.system]) {
    assert.match(system, /study mode/i)
    assert.match(system, /graded answers|complete (report|solution)|finished report|do not write/i)
  }
  assert.match(kit.system, /TODO/)
})

test('kit prompt requires prohibitions, limits, submission and integrity', () => {
  const kit = buildKitPrompt({
    title: 'Mario',
    deadline: null,
    truth: '- hashes for bricks',
    includeSkeleton: false,
    constraints: '- [prohibition] do not view others’ solutions'
  })
  assert.match(kit.system, /prohibition/i)
  assert.match(kit.system, /limit/i)
  assert.match(kit.system, /submission/i)
  assert.match(kit.system, /integrity/i)
  assert.match(kit.user, /Constraints/)
  assert.match(kit.user, /do not view others/)
})

test('constraint prompt quotes the brief and types the span', () => {
  const prompt = buildConstraintPrompt({
    title: 'Honesty',
    sources: [{ id: 'brief', title: 'Honesty', body: 'Using AI-based software other than CS50 is not permitted.' }]
  })
  assert.match(prompt.system, /prohibition/i)
  assert.match(prompt.system, /quote/i)
  assert.match(prompt.user, /Using AI-based software/)
  assert.match(prompt.user, /"type"/)
})

test('truth prompt prefers mark-costing lines over chrome', () => {
  const truth = buildTruthPrompt({ title: 'Mario', deadline: null, sources: [] })
  assert.match(truth.user, /At most 10 lines/)
  assert.match(truth.system, /prohibition|integrity|submission/i)
})

test('a long bullet checklist is still study-safe', () => {
  const bullets = Array.from({ length: 20 }, (_, i) => `- [ ] Keep constraint ${i} from the brief`).join('\n')
  assert.equal(studySafe(`# Checklist\n\n${bullets}`, 'checklist'), true)
})

test('compose stays on a Gmail draft URL the user sends', () => {
  const url = gmailComposeUrl({
    to: 'tutor@college.edu',
    subject: 'Question about DBMS',
    body: 'Could you clarify the brief?'
  })
  const parsed = new URL(url)
  assert.equal(parsed.protocol, 'https:')
  assert.equal(parsed.hostname, 'mail.google.com')
  assert.equal(parsed.searchParams.get('view'), 'cm')
  assert.equal(parsed.searchParams.get('to'), 'tutor@college.edu')
  assert.equal(parsed.searchParams.get('su'), 'Question about DBMS')
})
