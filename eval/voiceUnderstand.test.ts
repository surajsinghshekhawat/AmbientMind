import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Task } from '../shared/types'
import { configureAi } from '../electron/services/ai'
import { planVoice, spokenFocus } from '../electron/services/voicePlan'

const NOW = new Date(2026, 10, 1, 16, 41)

function task(id: string, title: string): Task {
  return {
    id,
    title,
    deadline: null,
    priority: 'medium',
    source: 'voice',
    sourceId: null,
    people: [],
    rawContext: null,
    confidence: 1,
    status: 'pending',
    createdAt: NOW.toISOString(),
    completedAt: null,
    snoozedUntil: null,
    sourceUrl: null,
    evidence: null
  }
}

function modelSays(plan: object): { prompts: string[] } {
  const seen = { prompts: [] as string[] }
  configureAi({
    preference: 'apple',
    apple: {
      status: async () => ({ available: true, reason: null, contextTokens: 4096 }),
      generate: async (params) => {
        seen.prompts.push(`${params.system}\n${params.prompt}`)
        return { content: JSON.stringify(plan), ms: 1 }
      }
    }
  })
  return seen
}

test('the model decides a messy spoken add, and code does not keep the wrapper words', async () => {
  const seen = modelSays({
    action: 'add',
    target: 'Call my friend',
    when: 'in 20 minutes',
    reply: 'Added.'
  })
  const plan = await planVoice({
    message: 'Add a task that I have to call my friend in 20 minutes',
    history: [],
    userName: 'Suraj',
    tasks: [],
    now: NOW
  })
  assert.equal(plan.action, 'add')
  assert.equal(plan.target, 'Call my friend')
  assert.equal(plan.when, 'in 20 minutes')
  assert.match(seen.prompts[0] ?? '', /Add a task that I have to call my friend/)
})

test('the model decides a remove, even when speech recognition garbles the line', async () => {
  modelSays({
    action: 'delete',
    target: 'Sorry, Remo, that task',
    when: null,
    reply: 'Removed it.'
  })
  const plan = await planVoice({
    message: "I'm telling you to remove a task that was already added, which is sorry, remove that task.",
    history: [],
    userName: 'Suraj',
    tasks: [task('junk', 'Sorry, Remo, that task')],
    now: NOW
  })
  assert.equal(plan.action, 'delete')
  assert.equal(plan.target, 'Sorry, Remo, that task')
})

test('the model can ask for a new window in a named app', async () => {
  modelSays({
    action: 'new_window',
    target: 'Cursor',
    when: null,
    reply: 'Opening a new Cursor window.'
  })
  const plan = await planVoice({
    message: "No, the app's name is cursor. I want you to open a new window inside that app",
    history: [{ role: 'user', content: 'Okay, can you open a new new window in cursor' }],
    userName: 'Suraj',
    tasks: [],
    now: NOW
  })
  assert.equal(plan.action, 'new_window')
  assert.equal(plan.target, 'Cursor')
})

test('ordinary talk stays a reply, not a task', async () => {
  modelSays({
    action: 'reply',
    target: null,
    when: null,
    reply: 'AmbientMind is the assistant on this Mac.'
  })
  const plan = await planVoice({
    message: 'What is ambient mine',
    history: [],
    userName: 'Suraj',
    tasks: [],
    now: NOW
  })
  assert.equal(plan.action, 'reply')
  assert.match(plan.reply, /AmbientMind/)
})

test('a spoken correction focuses the model on the last request', () => {
  assert.equal(
    spokenFocus('Remove the task in courts, okay, add a task, remind me to call my friend.'),
    'add a task, remind me to call my friend.'
  )
  assert.equal(spokenFocus('Okay, can you open a new new window in cursor'), 'can you open a new new window in cursor')
})

test('saved facts about the user are in the spoken prompt', async () => {
  const seen = modelSays({
    action: 'reply',
    target: null,
    when: null,
    reply: 'You teach CS50.'
  })
  await planVoice({
    message: 'what do I teach',
    history: [],
    userName: 'Suraj',
    tasks: [],
    now: NOW,
    aboutMe: 'Role: teacher\n- I teach CS50 on Tuesdays'
  })
  assert.match(seen.prompts[0] ?? '', /I teach CS50 on Tuesdays/)
})

test('a broken model answer does not become a task', async () => {
  configureAi({
    preference: 'apple',
    apple: {
      status: async () => ({ available: true, reason: null, contextTokens: 4096 }),
      generate: async () => ({ content: 'not json', ms: 1 })
    }
  })
  const plan = await planVoice({
    message: 'Close yourself',
    history: [],
    userName: 'Suraj',
    tasks: [],
    now: NOW
  })
  assert.equal(plan.action, 'reply')
  assert.ok(plan.reply.length > 0)
})
