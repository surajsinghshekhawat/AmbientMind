import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveAppName, matchInstalledApp } from '../shared/desktopCommands'
import { parseCompanionIntent } from '../shared/intent'
import { routeVoice } from '../shared/voiceIntent'

test('open Google Chrome is an app launch, including polite and spoken names', () => {
  assert.equal(routeVoice('open google chrome').kind, 'drive')
  assert.deepEqual(parseCompanionIntent('open google chrome'), { kind: 'open-app', name: 'google chrome' })
  assert.equal(routeVoice('can you open google chrome?').kind, 'drive')
  assert.equal(routeVoice('please open the Google Chrome application').kind, 'drive')
  assert.equal(resolveAppName('google chrome', 'mac'), 'Google Chrome')
  assert.equal(resolveAppName('Google Chrome application', 'mac'), 'Google Chrome')
  assert.equal(resolveAppName('google chrome', 'win'), 'chrome')
})

test('corrections are not added as tasks', () => {
  const justOpen = routeVoice('no, just open the google chrome application')
  assert.equal(justOpen.kind, 'correct')
  if (justOpen.kind === 'correct') {
    assert.equal(justOpen.then.kind, 'drive')
    if (justOpen.then.kind === 'drive') assert.equal(justOpen.then.intent.kind, 'open-app')
  }

  const undoAndOpen = routeVoice("no that wasn't a task, remove it, and open google chrome")
  assert.equal(undoAndOpen.kind, 'correct')
  if (undoAndOpen.kind === 'correct') {
    assert.equal(undoAndOpen.undo, true)
    assert.equal(undoAndOpen.then.kind, 'drive')
  }

  assert.equal(routeVoice("no that wasn't a task, remove it").kind, 'correct')
  assert.equal(routeVoice('buy milk tomorrow').kind, 'add')
})

test('an unlisted app can still match an installed name', () => {
  assert.equal(matchInstalledApp('spotify', ['Spotify', 'Safari', 'Notes']), 'Spotify')
  assert.equal(matchInstalledApp('visual studio code', ['Visual Studio Code', 'Code']), 'Visual Studio Code')
  assert.equal(matchInstalledApp('grades', ['Spotify', 'Safari']), null)
})
