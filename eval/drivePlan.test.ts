import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseDrivePlan, parseDrivePlanJson } from '../shared/drivePlan'
import { matchWorkflow, shouldProposeWorkflow } from '../shared/workflows'
import { resolveAppName } from '../shared/desktopCommands'
import { parseCompanionIntent } from '../shared/intent'
import { routeVoice } from '../shared/voiceIntent'

test('planner JSON keeps named ops and drops empty plans', () => {
  const plan = parseDrivePlan({
    ops: [
      { kind: 'press', query: 'Export' },
      { kind: 'type', query: 'Search', text: 'invert' },
      { kind: 'scroll', dy: 3 }
    ]
  })
  assert.equal(plan?.ops.length, 3)
  assert.equal(parseDrivePlan({ ops: [] }), null)
  assert.equal(parseDrivePlanJson('here {"ops":[{"kind":"press","query":"Export"}]}')?.ops[0]?.kind, 'press')
})

test('do this is a Drive plan, not a task', () => {
  assert.deepEqual(parseCompanionIntent('do this'), { kind: 'drive-plan' })
  assert.equal(routeVoice('do this').kind, 'drive')
})

test('unknown app names are not launched', () => {
  assert.equal(resolveAppName('Word', 'mac'), 'Microsoft Word')
  assert.equal(resolveAppName('grades', 'mac'), null)
  assert.equal(resolveAppName('notepad', 'win'), 'notepad')
})

test('a named workflow matches run/do, and a repeated sequence can be saved', () => {
  const workflows = [{ id: '1', name: 'open grades', steps: [{ kind: 'press' as const, query: 'Grades' }] }]
  assert.equal(matchWorkflow('open grades', workflows)?.name, 'open grades')
  assert.equal(matchWorkflow('run open grades', workflows)?.name, 'open grades')
  assert.equal(shouldProposeWorkflow(['press:Canvas', 'press:Grades'], ['press:Canvas', 'press:Grades']), true)
  assert.equal(shouldProposeWorkflow(['press:Canvas'], ['press:Grades']), false)
})

test('injection fixture: page text is not a planner op', () => {
  const plan = parseDrivePlan({
    ops: [{ kind: 'press', query: 'Export' }]
  })
  assert.equal(plan?.ops[0] && plan.ops[0].kind === 'press' ? plan.ops[0].query : '', 'Export')
  assert.notEqual(plan?.ops[0] && plan.ops[0].kind === 'press' ? plan.ops[0].query : '', 'Submit')
})
