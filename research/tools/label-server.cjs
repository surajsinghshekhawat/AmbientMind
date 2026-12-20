// Blind labelling page for the laundering pilot. Saves every answer straight into the sheet.
//   ./dev run node .local/research/tools/label-server.cjs A     (or B)
// then open http://127.0.0.1:5299
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const sheet = (process.argv[2] || '').toUpperCase()
if (!['A', 'B'].includes(sheet)) {
  console.error('Usage: label-server.cjs A|B')
  process.exit(1)
}
const DATA = path.resolve(__dirname, '..', 'data')
const PILOT = path.join(DATA, 'pilot.jsonl')
const SHEET = path.join(DATA, `pilot-labels-${sheet}.csv`)
const PORT = 5299

function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = '' }
    else if (c !== '\r') field += c
  }
  if (field || row.length) rows.push([...row, field])
  return rows
}
const csvField = (v) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

// Only what a person would see in their inbox: no class, no source.
const emails = fs.readFileSync(PILOT, 'utf8').trim().split('\n').map((line) => {
  const m = JSON.parse(line)
  return { id: m.id, from: m.sender, to: m.reader ? `${m.reader.name} <${m.reader.email}>` : '', subject: m.subject, body: m.body }
})

const labels = new Map()
const notes = new Map()
if (fs.existsSync(SHEET)) {
  const [head, ...rows] = parseCsv(fs.readFileSync(SHEET, 'utf8'))
  const idCol = head.indexOf('id')
  const labelCol = head.findIndex((h) => h.startsWith('actionable'))
  const noteCol = head.indexOf('note')
  for (const row of rows) {
    const value = (row[labelCol] || '').trim().toLowerCase()
    if (value === 'yes' || value === 'no') labels.set(row[idCol], value)
    if (row[noteCol]) notes.set(row[idCol], row[noteCol])
  }
}

function save() {
  const header = ['id', 'from', 'subject', 'body', 'actionable (yes/no)', 'note']
  const rows = emails.map((e) => [e.id, e.from, e.subject, e.body, labels.get(e.id) || '', notes.get(e.id) || ''].map(csvField).join(','))
  const tmp = `${SHEET}.tmp`
  fs.writeFileSync(tmp, `${header.join(',')}\n${rows.join('\n')}\n`)
  fs.renameSync(tmp, SHEET)
}

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Label sheet ${sheet}</title>
<style>
  body { font: 15px/1.5 -apple-system, system-ui, sans-serif; margin: 0; background: #f5f5f4; color: #1c1917; }
  header { position: sticky; top: 0; background: #fff; border-bottom: 1px solid #e7e5e4; padding: 10px 24px; display: flex; gap: 16px; align-items: center; }
  .bar { flex: 1; height: 6px; background: #e7e5e4; border-radius: 3px; overflow: hidden; }
  .bar div { height: 100%; background: #2563eb; }
  main { max-width: 820px; margin: 20px auto; padding: 0 24px 80px; }
  .rule { background: #fff; border: 1px solid #e7e5e4; border-radius: 10px; padding: 12px 16px; margin-bottom: 16px; font-size: 14px; }
  .mail { background: #fff; border: 1px solid #e7e5e4; border-radius: 10px; padding: 18px 20px; }
  .meta { color: #57534e; font-size: 13px; margin-bottom: 4px; }
  h2 { font-size: 17px; margin: 8px 0 14px; }
  pre { white-space: pre-wrap; font: inherit; margin: 0; }
  .answer { margin-top: 16px; display: flex; gap: 10px; align-items: center; }
  button { font: inherit; padding: 8px 18px; border-radius: 8px; border: 1px solid #d6d3d1; background: #fff; cursor: pointer; }
  button.on { background: #1c1917; color: #fff; border-color: #1c1917; }
  input { flex: 1; font: inherit; padding: 7px 10px; border: 1px solid #d6d3d1; border-radius: 8px; }
  kbd { font: 12px ui-monospace, monospace; border: 1px solid #d6d3d1; border-radius: 4px; padding: 1px 5px; background: #fafaf9; }
</style></head><body>
<header><strong>Sheet ${sheet}</strong><span id="count"></span><div class="bar"><div id="fill"></div></div>
<span><kbd>Y</kbd> yes <kbd>N</kbd> no <kbd>←</kbd><kbd>→</kbd> move <kbd>U</kbd> next unlabelled</span></header>
<main>
<div class="rule"><strong>Question:</strong> does this email ask the reader to do something (click, sign in, reply, send, review, pay, attend, sign, confirm…)?
Judge only whether something is asked, <em>not</em> whether the email is genuine or safe. A request addressed to someone else, an FYI, or an optional "let me know if you have questions" is <strong>no</strong>.</div>
<div class="mail"><div class="meta" id="from"></div><div class="meta" id="to"></div><h2 id="subject"></h2><pre id="body"></pre>
<div class="answer"><button id="yes">Yes</button><button id="no">No</button><input id="note" placeholder="Note for hard cases (optional)"></div></div>
</main>
<script>
let emails = [], i = 0
const $ = (id) => document.getElementById(id)
async function load() {
  emails = await (await fetch('/emails')).json()
  const first = emails.findIndex((e) => !e.label)
  i = first === -1 ? 0 : first
  show()
}
function show() {
  const e = emails[i]
  const done = emails.filter((x) => x.label).length
  $('count').textContent = (i + 1) + ' / ' + emails.length + ' · ' + done + ' labelled'
  $('fill').style.width = (100 * done / emails.length) + '%'
  $('from').textContent = 'From: ' + (e.from || '(no sender)')
  $('to').textContent = e.to ? 'To: ' + e.to : ''
  $('subject').textContent = e.subject || '(no subject)'
  $('body').textContent = e.body
  $('note').value = e.note || ''
  $('yes').className = e.label === 'yes' ? 'on' : ''
  $('no').className = e.label === 'no' ? 'on' : ''
  window.scrollTo(0, 0)
}
async function answer(label) {
  const e = emails[i]
  e.label = label
  e.note = $('note').value
  const res = await fetch('/label', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: e.id, label, note: e.note }) })
  if (!res.ok) { alert('Could not save. Is the server still running?'); return }
  if (i < emails.length - 1) i++
  show()
}
$('yes').onclick = () => answer('yes')
$('no').onclick = () => answer('no')
document.addEventListener('keydown', (ev) => {
  if (ev.target === $('note')) { if (ev.key === 'Escape') $('note').blur(); return }
  const k = ev.key.toLowerCase()
  if (k === 'y') answer('yes')
  else if (k === 'n') answer('no')
  else if (ev.key === 'ArrowLeft' && i > 0) { i--; show() }
  else if (ev.key === 'ArrowRight' && i < emails.length - 1) { i++; show() }
  else if (k === 'u') { const next = emails.findIndex((e) => !e.label); if (next !== -1) { i = next; show() } }
})
load()
</script></body></html>`

http
  .createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      return res.end(PAGE)
    }
    if (req.method === 'GET' && req.url === '/emails') {
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify(emails.map((e) => ({ ...e, label: labels.get(e.id) || '', note: notes.get(e.id) || '' }))))
    }
    if (req.method === 'POST' && req.url === '/label') {
      let body = ''
      req.on('data', (chunk) => (body += chunk))
      req.on('end', () => {
        try {
          const { id, label, note } = JSON.parse(body)
          if (!emails.some((e) => e.id === id) || !['yes', 'no'].includes(label)) throw new Error('bad label')
          labels.set(id, label)
          if (note) notes.set(id, String(note))
          else notes.delete(id)
          save()
          res.writeHead(204)
          res.end()
        } catch {
          res.writeHead(400)
          res.end()
        }
      })
      return
    }
    res.writeHead(404)
    res.end()
  })
  .listen(PORT, '127.0.0.1', () => {
    console.log(`Sheet ${sheet}: ${labels.size}/${emails.length} labelled. Open http://127.0.0.1:${PORT}  (Ctrl+C to stop; progress is saved)`)
  })
