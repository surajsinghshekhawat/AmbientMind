import assert from 'node:assert/strict'
import { deflateRawSync } from 'node:zlib'
import test from 'node:test'
import { chunkText, indexedKind } from '../shared/fileIndex'
import { docxText, pptxText, xmlToText, zipFiles } from '../shared/officeXml'

function zip(files: Record<string, string>): Buffer {
  const locals: Buffer[] = []
  const centrals: Buffer[] = []
  let offset = 0
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text, 'utf8')
    const compressed = deflateRawSync(raw)
    const nameBuf = Buffer.from(name, 'utf8')
    const local = Buffer.alloc(30 + nameBuf.length + compressed.length)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(8, 8)
    local.writeUInt32LE(raw.length, 22)
    local.writeUInt32LE(compressed.length, 18)
    local.writeUInt16LE(nameBuf.length, 26)
    nameBuf.copy(local, 30)
    compressed.copy(local, 30 + nameBuf.length)
    const central = Buffer.alloc(46 + nameBuf.length)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(8, 10)
    central.writeUInt32LE(compressed.length, 20)
    central.writeUInt32LE(raw.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt32LE(offset, 42)
    nameBuf.copy(central, 46)
    locals.push(local)
    centrals.push(central)
    offset += local.length
  }
  const eocd = Buffer.alloc(22)
  const centralStart = offset
  const centralSize = centrals.reduce((n, buf) => n + buf.length, 0)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(centrals.length, 8)
  eocd.writeUInt16LE(centrals.length, 10)
  eocd.writeUInt32LE(centralSize, 12)
  eocd.writeUInt32LE(centralStart, 16)
  return Buffer.concat([...locals, ...centrals, eocd])
}

test('docx and pptx text come from the XML inside the zip', () => {
  const docx = zip({
    'word/document.xml': '<w:p><w:t>Read chapter 4</w:t></w:p><w:p><w:t>Bring notes.</w:t></w:p>'
  })
  assert.match(docxText(docx), /Read chapter 4/)
  assert.match(docxText(docx), /Bring notes/)
  const pptx = zip({
    'ppt/slides/slide2.xml': '<a:p><a:t>Second</a:t></a:p>',
    'ppt/slides/slide1.xml': '<a:p><a:t>First</a:t></a:p>'
  })
  assert.equal(pptxText(pptx).replace(/\s+/g, ' ').trim(), 'First Second')
})

test('zip reader and xml entities', () => {
  const buf = zip({ 'a.txt': 'hello' })
  assert.equal(zipFiles(buf).get('a.txt')?.toString(), 'hello')
  assert.equal(xmlToText('<w:p><w:t>A &amp; B</w:t></w:p>'), 'A & B')
})

test('only linked kinds are indexed, and chunks overlap', () => {
  assert.equal(indexedKind('notes.md'), 'text')
  assert.equal(indexedKind('lab.py'), 'code')
  assert.equal(indexedKind('slides.pptx'), 'pptx')
  assert.equal(indexedKind('brief.pdf'), 'pdf')
  assert.equal(indexedKind('secret.key'), null)
  const chunks = chunkText('a'.repeat(50) + ' ' + 'b'.repeat(50), 40, 10)
  assert.ok(chunks.length >= 2)
})
