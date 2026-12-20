import { inflateRawSync } from 'node:zlib'

const EOCD = 0x06054b50
const CEN = 0x02014b50

function findEocd(buf: Buffer): number {
  const start = Math.max(0, buf.length - 65_557)
  for (let i = buf.length - 22; i >= start; i--) {
    if (buf.readUInt32LE(i) === EOCD) return i
  }
  return -1
}

/** Minimal ZIP reader for Office Open XML. ZIP64 is out of scope. */
export function zipFiles(buf: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>()
  const eocd = findEocd(buf)
  if (eocd < 0) return files
  const count = buf.readUInt16LE(eocd + 10)
  let offset = buf.readUInt32LE(eocd + 16)
  for (let n = 0; n < count && offset + 46 <= buf.length; n++) {
    if (buf.readUInt32LE(offset) !== CEN) break
    const method = buf.readUInt16LE(offset + 10)
    const compSize = buf.readUInt32LE(offset + 20)
    const nameLen = buf.readUInt16LE(offset + 28)
    const extraLen = buf.readUInt16LE(offset + 30)
    const commentLen = buf.readUInt16LE(offset + 32)
    const localOff = buf.readUInt32LE(offset + 42)
    const name = buf.toString('utf8', offset + 46, offset + 46 + nameLen)
    offset += 46 + nameLen + extraLen + commentLen
    if (localOff + 30 > buf.length) continue
    const locNameLen = buf.readUInt16LE(localOff + 26)
    const locExtra = buf.readUInt16LE(localOff + 28)
    const dataStart = localOff + 30 + locNameLen + locExtra
    const compressed = buf.subarray(dataStart, dataStart + compSize)
    try {
      const data = method === 0 ? Buffer.from(compressed) : method === 8 ? inflateRawSync(compressed) : null
      if (data) files.set(name.replace(/\\/g, '/'), data)
    } catch {
      // A bad entry is skipped; the rest of the archive can still be useful.
    }
  }
  return files
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
}

/** WordprocessingML / DrawingML to readable text. Tags become line breaks. */
export function xmlToText(xml: string): string {
  const withBreaks = xml
    .replace(/<\/w:p>/g, '\n')
    .replace(/<\/a:p>/g, '\n')
    .replace(/<w:br\b[^/]*\/>/g, '\n')
    .replace(/<[^>]+>/g, '')
  return decodeEntities(withBreaks)
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function docxText(buf: Buffer): string {
  const xml = zipFiles(buf).get('word/document.xml')
  return xml ? xmlToText(xml.toString('utf8')) : ''
}

export function pptxText(buf: Buffer): string {
  const files = zipFiles(buf)
  const slides = [...files.keys()]
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  return slides
    .map((name) => xmlToText(files.get(name)!.toString('utf8')))
    .filter(Boolean)
    .join('\n\n')
}
