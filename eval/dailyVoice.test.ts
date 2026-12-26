import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseCapture } from '../shared/capture'
import { parseCompanionIntent } from '../shared/intent'
import { routeVoice, type VoiceRoute } from '../shared/voiceIntent'

const NOW = new Date(2026, 10, 2, 12, 0, 0)

type Expect =
  | { kind: 'add'; title: string; deadline?: boolean }
  | { kind: 'command'; type: string; query?: string }
  | { kind: 'drive'; intent: string }
  | { kind: 'screen-help' }
  | { kind: 'screen-capture' }
  | { kind: 'chat' }
  | { kind: 'mail' }
  | { kind: 'session' }
  | { kind: 'open' }
  | { kind: 'memory' }
  | { kind: 'correct' }

interface Case {
  say: string
  expect: Expect
}

function kindOf(route: VoiceRoute): string {
  if (route.kind === 'command') return `command:${route.command.type}`
  if (route.kind === 'drive') return `drive:${route.intent.kind}`
  return route.kind
}

function assertCase(row: Case): void {
  const route = routeVoice(row.say)
  const want = row.expect
  if (want.kind === 'add') {
    assert.equal(route.kind, 'add', `${row.say} -> ${kindOf(route)}`)
    const parsed = parseCapture(row.say, NOW)
    assert.equal(parsed.title, want.title, row.say)
    if (want.deadline) assert.ok(parsed.deadline, `${row.say} needs a deadline`)
    else if (want.deadline === false) assert.equal(parsed.deadline, null, row.say)
    return
  }
  if (want.kind === 'command') {
    assert.equal(route.kind, 'command', `${row.say} -> ${kindOf(route)}`)
    if (route.kind !== 'command') return
    assert.equal(route.command.type, want.type, row.say)
    if (want.query !== undefined && 'query' in route.command) {
      assert.equal(route.command.query, want.query, row.say)
    }
    return
  }
  if (want.kind === 'drive') {
    assert.equal(route.kind, 'drive', `${row.say} -> ${kindOf(route)}`)
    if (route.kind === 'drive') assert.equal(route.intent.kind, want.intent, row.say)
    return
  }
  assert.equal(route.kind, want.kind, `${row.say} -> ${kindOf(route)}`)
}

const CASES: Case[] = [
  // The two failures from this conversation.
  { say: 'okay remove the task open google chrome', expect: { kind: 'command', type: 'delete', query: 'open google chrome' } },
  {
    say: 'okay add a task remind me to call my friend in 20 mins',
    expect: { kind: 'add', title: 'Call my friend', deadline: true }
  },

  // Adding tasks: wrappers stay out of the title.
  { say: 'okay add a task buy milk', expect: { kind: 'add', title: 'Buy milk' } },
  { say: 'add a task buy milk tomorrow', expect: { kind: 'add', title: 'Buy milk', deadline: true } },
  { say: 'create a task email Sarah the budget', expect: { kind: 'add', title: 'Email Sarah the budget' } },
  { say: 'make a task finish the lab report by Friday', expect: { kind: 'add', title: 'Finish the lab report', deadline: true } },
  { say: 'new task pay rent', expect: { kind: 'add', title: 'Pay rent' } },
  { say: 'please add a todo call the dentist', expect: { kind: 'add', title: 'Call the dentist' } },
  { say: 'remind me to call my friend in 20 minutes', expect: { kind: 'add', title: 'Call my friend', deadline: true } },
  { say: 'remind me to shower today in a hour', expect: { kind: 'add', title: 'Shower', deadline: true } },
  { say: 'remember to submit the form tomorrow', expect: { kind: 'add', title: 'Submit the form', deadline: true } },
  { say: "don't forget to water the plants", expect: { kind: 'add', title: 'Water the plants' } },
  { say: 'I need to book the dentist', expect: { kind: 'add', title: 'Book the dentist' } },
  { say: 'I have to send the invoice by Friday', expect: { kind: 'add', title: 'Send the invoice', deadline: true } },
  { say: 'add a reminder to call mom', expect: { kind: 'add', title: 'Call mom' } },
  { say: 'set a reminder to stretch in 20 minutes', expect: { kind: 'add', title: 'Stretch', deadline: true } },
  { say: 'can you add a task pick up the parcel', expect: { kind: 'add', title: 'Pick up the parcel' } },
  { say: 'buy milk tomorrow', expect: { kind: 'add', title: 'Buy milk', deadline: true } },
  { say: 'email Sarah the budget', expect: { kind: 'add', title: 'Email Sarah the budget' } },
  { say: 'finish the vendor questionnaire by Thursday', expect: { kind: 'add', title: 'Finish the vendor questionnaire', deadline: true } },
  { say: 'Call mum tomorrow at 5pm', expect: { kind: 'add', title: 'Call mum', deadline: true } },
  { say: 'put milk on my list', expect: { kind: 'add', title: 'Put milk on my list' } },
  { say: 'todo wash the dishes', expect: { kind: 'add', title: 'Wash the dishes' } },
  { say: 'note to self renew passport next week', expect: { kind: 'add', title: 'Renew passport', deadline: true } },

  // Removing, undoing, finishing.
  { say: 'remove the task open google chrome', expect: { kind: 'command', type: 'delete', query: 'open google chrome' } },
  { say: 'delete the buy milk task', expect: { kind: 'command', type: 'delete', query: 'buy milk' } },
  { say: 'remove buy milk from my list', expect: { kind: 'command', type: 'delete', query: 'buy milk' } },
  { say: 'delete that task', expect: { kind: 'command', type: 'delete', query: '' } },
  { say: 'remove the last task', expect: { kind: 'command', type: 'delete', query: '' } },
  { say: 'take call mom off my list', expect: { kind: 'command', type: 'delete', query: 'call mom' } },
  { say: 'undo that', expect: { kind: 'command', type: 'undo' } },
  { say: 'undo', expect: { kind: 'command', type: 'undo' } },
  { say: 'mark done', expect: { kind: 'command', type: 'done' } },
  { say: 'mark the report done', expect: { kind: 'command', type: 'done', query: 'report' } },
  { say: "that's done", expect: { kind: 'command', type: 'done' } },
  { say: 'snooze DBMS until Friday', expect: { kind: 'command', type: 'snooze' } },
  { say: 'hide that until tomorrow', expect: { kind: 'command', type: 'snooze' } },
  { say: "no that wasn't a task, remove it", expect: { kind: 'correct' } },
  { say: 'no, just open the google chrome application', expect: { kind: 'correct' } },
  { say: 'Okay, remind me in 20 minutes to watch YouTube', expect: { kind: 'add', title: 'Watch YouTube', deadline: true } },
  { say: 'remove the task', expect: { kind: 'command', type: 'delete', query: '' } },
  { say: 'sorry remove that task', expect: { kind: 'correct' } },
  { say: 'Uh Sorry, Remo, that task', expect: { kind: 'command', type: 'delete', query: '' } },
  { say: 'I told you to remove the task', expect: { kind: 'command', type: 'delete', query: '' } },
  { say: 'remove both of the tasks', expect: { kind: 'command', type: 'delete', query: 'both' } },
  { say: 'I told you to remove the task. So now remove both of the task', expect: { kind: 'command', type: 'delete', query: 'both' } },
  { say: 'Buddy I told remove the task', expect: { kind: 'command', type: 'delete', query: '' } },

  // Opening apps, files, settings, Gmail.
  { say: 'open google chrome', expect: { kind: 'drive', intent: 'open-app' } },
  { say: 'can you open google chrome?', expect: { kind: 'drive', intent: 'open-app' } },
  { say: 'please open the Google Chrome application', expect: { kind: 'drive', intent: 'open-app' } },
  { say: 'open Word', expect: { kind: 'drive', intent: 'open-app' } },
  { say: 'launch Safari', expect: { kind: 'drive', intent: 'open-app' } },
  { say: 'start Spotify', expect: { kind: 'drive', intent: 'open-app' } },
  { say: 'open Finder', expect: { kind: 'drive', intent: 'open-app' } },
  { say: 'open Notes', expect: { kind: 'drive', intent: 'open-app' } },
  { say: 'open Terminal', expect: { kind: 'drive', intent: 'open-app' } },
  { say: 'open VS Code', expect: { kind: 'drive', intent: 'open-app' } },
  { say: 'open settings', expect: { kind: 'command', type: 'open-settings' } },
  { say: 'open AmbientMind settings', expect: { kind: 'command', type: 'open-settings' } },
  { say: 'go to settings', expect: { kind: 'command', type: 'open-settings' } },
  { say: 'open system settings', expect: { kind: 'drive', intent: 'open-app' } },
  { say: 'open gmail', expect: { kind: 'open' } },
  { say: 'open https://example.com/brief.pdf', expect: { kind: 'open' } },
  { say: 'open ~/Papers/brief.pdf', expect: { kind: 'open' } },
  { say: 'open a new tab', expect: { kind: 'drive', intent: 'new-tab' } },
  { say: 'new tab', expect: { kind: 'drive', intent: 'new-tab' } },

  // Screen, click, scroll, search, draw.
  { say: 'scroll down', expect: { kind: 'drive', intent: 'drive-scroll' } },
  { say: 'scroll up', expect: { kind: 'drive', intent: 'drive-scroll' } },
  { say: 'scroll a bit', expect: { kind: 'drive', intent: 'drive-scroll' } },
  { say: 'click Export', expect: { kind: 'drive', intent: 'drive-press' } },
  { say: 'press the Submit button', expect: { kind: 'drive', intent: 'drive-press' } },
  { say: 'tap Save', expect: { kind: 'drive', intent: 'drive-press' } },
  { say: 'click the login button', expect: { kind: 'drive', intent: 'drive-press' } },
  { say: 'where is Export?', expect: { kind: 'screen-help' } },
  { say: 'what does this error mean?', expect: { kind: 'screen-help' } },
  { say: "what's on my screen", expect: { kind: 'screen-help' } },
  { say: "tell me what's on my screen", expect: { kind: 'screen-help' } },
  { say: "explain what's on my screen", expect: { kind: 'screen-help' } },
  { say: 'explain my screen', expect: { kind: 'screen-help' } },
  { say: 'look at my screen and explain it', expect: { kind: 'screen-help' } },
  { say: 'describe this window', expect: { kind: 'screen-help' } },
  { say: "add what's on my screen", expect: { kind: 'screen-capture' } },
  { say: 'capture my screen', expect: { kind: 'screen-capture' } },
  { say: 'search the web for weather', expect: { kind: 'drive', intent: 'web-search' } },
  { say: 'google the capital of France', expect: { kind: 'drive', intent: 'web-search' } },
  { say: 'look up Ohm’s law', expect: { kind: 'drive', intent: 'web-search' } },
  { say: 'search online for train times', expect: { kind: 'drive', intent: 'web-search' } },
  { say: 'search invert', expect: { kind: 'drive', intent: 'search' } },
  { say: 'move the cursor to Export', expect: { kind: 'drive', intent: 'drive-move' } },
  { say: 'hover over Submit', expect: { kind: 'drive', intent: 'drive-move' } },
  { say: 'circle Export', expect: { kind: 'drive', intent: 'guide-draw' } },
  { say: 'draw a box around Save', expect: { kind: 'drive', intent: 'guide-draw' } },
  { say: 'do this', expect: { kind: 'drive', intent: 'drive-plan' } },
  { say: 'do that', expect: { kind: 'drive', intent: 'drive-plan' } },
  { say: 'stop', expect: { kind: 'drive', intent: 'stop' } },

  // Mail, work, questions, sessions.
  { say: 'check my gmail', expect: { kind: 'mail' } },
  { say: 'check my email', expect: { kind: 'mail' } },
  { say: 'explain the latest mail', expect: { kind: 'mail' } },
  { say: 'summarize my inbox', expect: { kind: 'mail' } },
  { say: 'any new mail?', expect: { kind: 'mail' } },
  { say: 'read my latest email', expect: { kind: 'mail' } },
  { say: "what's in my inbox", expect: { kind: 'mail' } },
  { say: 'explain my work', expect: { kind: 'chat' } },
  { say: 'what am I working on', expect: { kind: 'chat' } },
  { say: "what's due today", expect: { kind: 'command', type: 'briefing' } },
  { say: 'brief me', expect: { kind: 'command', type: 'briefing' } },
  { say: 'help me with DBMS', expect: { kind: 'session' } },
  { say: 'resume the lab report', expect: { kind: 'session' } },
  { say: 'Hi', expect: { kind: 'chat' } },
  { say: 'hello', expect: { kind: 'chat' } },
  { say: 'thanks', expect: { kind: 'chat' } },
  { say: 'How are you?', expect: { kind: 'chat' } },
  { say: 'What is a linked list?', expect: { kind: 'chat' } },
  { say: 'what time is it', expect: { kind: 'chat' } },
  { say: 'explain recursion', expect: { kind: 'chat' } },
  { say: 'how do I write a for loop', expect: { kind: 'chat' } },
  { say: 'change this setting', expect: { kind: 'chat' } },
  { say: 'what can you do', expect: { kind: 'chat' } },

  // Memory and ordinary speech that must stay tasks.
  { say: 'remember I teach CS50 on Tuesdays', expect: { kind: 'memory' } },
  { say: 'forget office hours', expect: { kind: 'memory' } },
  { say: 'drop the kids at school tomorrow', expect: { kind: 'add', title: 'Drop the kids at school', deadline: true } },
  { say: 'cancel the meeting with Sam', expect: { kind: 'add', title: 'Cancel the meeting with Sam' } },
  { say: 'remove the background from the poster', expect: { kind: 'add', title: 'Remove the background from the poster' } },
  { say: 'check the oven in 20 minutes', expect: { kind: 'add', title: 'Check the oven', deadline: true } },
  { say: 'fix the screen door tomorrow', expect: { kind: 'add', title: 'Fix the screen door', deadline: true } },

  // Grammar miss: talk goes to the model, not onto the task list.
  { say: "that's dumb", expect: { kind: 'chat' } },
  { say: 'I was just talking', expect: { kind: 'chat' } },
  { say: 'are you listening', expect: { kind: 'chat' } },
  { say: 'you misunderstood me', expect: { kind: 'chat' } },
  { say: "I didn't mean that", expect: { kind: 'chat' } },
  { say: 'get rid of the youtube one', expect: { kind: 'chat' } }
]

test('everyday spoken requests route and title correctly', () => {
  assert.ok(CASES.length >= 100, `need 100+ cases, got ${CASES.length}`)
  const failures: string[] = []
  for (const row of CASES) {
    try {
      assertCase(row)
    } catch (err) {
      failures.push((err as Error).message)
    }
  }
  assert.equal(failures.length, 0, failures.join('\n'))
})

test('open Google Chrome still names the Chrome app', () => {
  assert.deepEqual(parseCompanionIntent('open google chrome'), { kind: 'open-app', name: 'google chrome' })
})
