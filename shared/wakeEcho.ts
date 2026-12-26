function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[“”"']/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** True when the mic heard the app's own last spoken reply. */
export function isEchoOfReply(heard: string, reply: string): boolean {
  const a = normalize(heard)
  const b = normalize(reply)
  if (!a || !b) return false
  if (a === b) return true
  const shorter = a.length < b.length ? a : b
  const longer = a.length < b.length ? b : a
  if (shorter.length < Math.ceil(longer.length * 0.6)) return false
  return longer.includes(shorter)
}
