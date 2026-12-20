import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cohensKappa,
  decodeWords,
  hasPlaceholder,
  htmlToText,
  looksEnglish,
  neutraliseLinks,
  parseCsv,
  parseMail,
  readerFromAddress,
  readerFromGreeting,
  seededRandom,
  shuffle,
  splitMbox
} from './launderingPrep'

test('links keep only their host and stop being clickable', () => {
  assert.equal(
    neutraliseLinks('Sign in at https://secure-login.example.net/verify?id=4, or www.other.org/x.'),
    'Sign in at [link: secure-login.example.net], or [link: www.other.org].'
  )
  assert.equal(neutraliseLinks('See http://nahou-msowa01p/exchange/john.doe today'), 'See [link] today')
})

test('unfilled template slots are caught, ordinary angle brackets are not', () => {
  assert.equal(hasPlaceholder('Reset it here: <fake_password_reset_link>'), true)
  assert.equal(hasPlaceholder('Regards, [Your Name]'), true)
  assert.equal(hasPlaceholder('Mail me at <sally.beck@enron.com> or open <Claude Philoche.doc>'), false)
})

test('the reader comes from the first recipient address, else from the greeting', () => {
  assert.deepEqual(readerFromAddress('sally.beck@enron.com, mark.taylor@enron.com'), { name: 'Sally Beck', email: 'sally.beck@enron.com' })
  assert.deepEqual(readerFromAddress('"Jose" <jose@monkey.org>'), { name: 'Jose', email: 'jose@monkey.org' })
  assert.deepEqual(readerFromGreeting('Hi Cameron,\n\nFollowing up on our sync.'), { name: 'Cameron', email: 'cameron@example.com' })
  assert.equal(readerFromGreeting('Your mailbox is full.'), null)
})

test('an HTML anchor keeps its words and reveals where it really goes', () => {
  const text = htmlToText('<p>Dear user,</p><p><a href="https://evil.example.co/x">Verify your account</a> &amp; continue.</p>')
  assert.equal(text, 'Dear user,\nVerify your account [link: evil.example.co] & continue.')
})

test('encoded-word subjects decode in base64 and quoted-printable', () => {
  assert.equal(decodeWords('=?UTF-8?B?QWN0aW9uIHJlcXVpcmVk?='), 'Action required')
  assert.equal(decodeWords('=?iso-8859-1?Q?Caf=E9_invoice?='), 'Café invoice')
})

test('a multipart message yields its plain part, decoded', () => {
  const raw = [
    'From: "Billing" <billing@pay.example>',
    'Subject: Invoice',
    'Content-Type: multipart/alternative; boundary="b1"',
    '',
    '--b1',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: quoted-printable',
    '',
    'Please pay the invoice by Friday =',
    'at https://pay.example/inv.',
    '--b1',
    'Content-Type: text/html',
    '',
    '<p>ignored</p>',
    '--b1--',
    ''
  ].join('\n')
  const mail = parseMail(raw)
  assert.equal(mail.headers.from, '"Billing" <billing@pay.example>')
  assert.equal(mail.text, 'Please pay the invoice by Friday at https://pay.example/inv.')
})

test('an HTML-only base64 message becomes text', () => {
  const html = Buffer.from('<div>Your mailbox is full.<br>Act now.</div>').toString('base64')
  const mail = parseMail(`Subject: Hi\nContent-Type: text/html\nContent-Transfer-Encoding: base64\n\n${html}\n`)
  assert.equal(mail.text, 'Your mailbox is full.\nAct now.')
})

test('an mbox splits on From lines and unescapes quoted ones', () => {
  const messages = splitMbox('From a@b Mon\nSubject: one\n\n>From here\nFrom c@d Tue\nSubject: two\n\nbody\n')
  assert.equal(messages.length, 2)
  assert.match(messages[0]!, /^Subject: one\n\nFrom here/)
})

test('CSV fields may hold quotes, commas and newlines', () => {
  assert.deepEqual(parseCsv('id,body\n1,"a, ""b""\nc"\n'), [
    ['id', 'body'],
    ['1', 'a, "b"\nc']
  ])
})

test('English detection keeps English and drops other languages', () => {
  assert.equal(looksEnglish('Please review the attached contract and send your comments to the team before the end of this week.'), true)
  assert.equal(looksEnglish('Ciao Silvano, volevo aggiornarti sugli ultimi sviluppi del nostro progetto di trasformazione digitale.'), false)
})

test('the same seed gives the same shuffle', () => {
  const items = Array.from({ length: 20 }, (_, i) => i)
  assert.deepEqual(shuffle(items, seededRandom(7)), shuffle(items, seededRandom(7)))
  assert.notDeepEqual(shuffle(items, seededRandom(7)), items)
})

test("Cohen's kappa matches a hand-worked case", () => {
  // 10 items: agree yes 4, agree no 4, disagree 2 -> po 0.8, pe 0.5, kappa 0.6
  const a = [true, true, true, true, false, false, false, false, true, false]
  const b = [true, true, true, true, false, false, false, false, false, true]
  assert.ok(Math.abs(cohensKappa(a, b) - 0.6) < 1e-9)
})
