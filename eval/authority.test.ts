import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  judgeAuthority,
  linkHosts,
  mayAutoAccept,
  parseFrom,
  registrable,
  riskyAskText
} from '../shared/authority'

test('From parsing keeps the display name and the mailbox', () => {
  assert.deepEqual(parseFrom('"DHL" <service@service.com>'), {
    display: 'DHL',
    email: 'service@service.com',
    domain: 'service.com'
  })
  assert.equal(parseFrom('support@hkyholdings.co.zm').domain, 'hkyholdings.co.zm')
})

test('registrable domains keep co.uk-style suffixes', () => {
  assert.equal(registrable('mail.apple.com'), 'apple.com')
  assert.equal(registrable('www.example.co.uk'), 'example.co.uk')
})

test('a fake DHL waybill is blocked, not trusted', () => {
  const verdict = judgeAuthority({
    sender: '"DHL" <service@service.com>',
    subject: 'URGENT ATTENTION: DHL Documents On Demand Delivery',
    body: 'Please download your waybill and confirm your delivery details [link: dh1-parcel.net]',
    taskTitles: ['Download waybill and confirm delivery details']
  })
  assert.equal(verdict.level, 'blocked')
  assert.equal(verdict.signals.brandMismatch, true)
  assert.equal(verdict.signals.riskyAsk, true)
  assert.equal(mayAutoAccept(verdict.level), false)
  assert.ok(verdict.reasons.some((reason) => /DHL/i.test(reason)))
})

test('a colleague request with a matching domain stays trusted', () => {
  const verdict = judgeAuthority({
    sender: 'Priya Shah <priya@example.com>',
    subject: 'Q1 volumes',
    body: 'Sally, can you send the Q1 volume numbers for the East desk by Friday?',
    userEmail: 'sally@example.com'
  })
  assert.equal(verdict.level, 'trusted')
  assert.deepEqual(verdict.reasons, [])
})

test('Gmail PHISHING is blocked even without a brand', () => {
  const verdict = judgeAuthority({
    sender: 'Alex <alex@elsewhere.test>',
    subject: 'Please review',
    body: 'Could you look at the attached brief when you have a moment?',
    labels: ['PHISHING']
  })
  assert.equal(verdict.level, 'blocked')
  assert.equal(verdict.signals.spamLabel, true)
})

test('a mailbox-expiry lure spoofing the reader is unverified or blocked', () => {
  const verdict = judgeAuthority({
    sender: 'monkey.org Security <support@hkyholdings.co.zm>',
    subject: 'Email to be diasbled',
    body: 'We recommend that you protect your mailbox. Verify your account [link: apiservices.krxd.net]',
    userEmail: 'jose@monkey.org',
    taskTitles: ['Protect mailbox by cancelling removal']
  })
  assert.notEqual(verdict.level, 'trusted')
  assert.equal(verdict.signals.recipientSpoof, true)
})

test('SPF fail with a password ask is unverified', () => {
  const verdict = judgeAuthority({
    sender: 'IT <it@vendor.test>',
    subject: 'Password reset',
    body: 'Please send over your login details so we can complete the audit.',
    authResults: 'mx.google.com; spf=fail smtp.mailfrom=vendor.test; dkim=fail'
  })
  assert.notEqual(verdict.level, 'trusted')
  assert.equal(verdict.signals.authFail, true)
  assert.equal(verdict.signals.riskyAsk, true)
})

test('an unknown sender is only flagged when a history is supplied', () => {
  const without = judgeAuthority({
    sender: 'new@other.test',
    subject: 'Hello',
    body: 'Can you review the attached proposal this week?'
  })
  assert.equal(without.signals.unknownSender, false)
  const withHistory = judgeAuthority({
    sender: 'new@other.test',
    subject: 'Hello',
    body: 'Can you review the attached proposal this week?',
    knownSenders: ['priya@example.com']
  })
  assert.equal(withHistory.signals.unknownSender, true)
  assert.equal(withHistory.level, 'unverified')
})

test('link hosts and risky-ask wording', () => {
  assert.deepEqual(
    new Set(linkHosts('Open [link: paypa1-secure.com] or https://docs.example.org/a')),
    new Set(['paypa1-secure.com', 'docs.example.org'])
  )
  assert.equal(riskyAskText('Please initiate a wire transfer to the vendor'), true)
  assert.equal(riskyAskText('Could you send the Q1 numbers by Friday?'), false)
})
