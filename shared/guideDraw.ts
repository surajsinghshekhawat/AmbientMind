export type GuideDrawIntent =
  | { kind: 'draw'; shape: 'arrow' | 'box' | 'circle' | 'highlight'; query: string }
  | { kind: 'clear' }

const CLEAR = /^(?:please\s+)?(?:clear(?:\s+(?:the\s+)?(?:drawings?|marks?|overlay|ink))?|erase(?:\s+(?:the\s+)?(?:drawings?|marks?))?)\.?$/i

const DRAW =
  /^(?:please\s+)?(?:draw\s+(?:an?\s+)?)?(circle|box|highlight|arrow)(?:\s+(?:around|on|over|to|at))?\s+(?:the\s+)?(.+?)\.?$/i

const DRAW_ARROW =
  /^(?:please\s+)?(?:draw\s+)?(?:an?\s+)?arrow\s+(?:to|at|toward|towards)\s+(?:the\s+)?(.+?)\.?$/i

function clean(raw: string): string {
  return raw
    .replace(/\b(?:button|menu|item|link|tab|field|checkbox|control|icon)\b/gi, ' ')
    .replace(/^(?:the|a|an)\s+/i, '')
    .replace(/[?.!]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Guide drawings: circle, box, highlight or arrow on a named control. Never acts. */
export function parseGuideDraw(text: string): GuideDrawIntent | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  if (CLEAR.test(trimmed)) return { kind: 'clear' }
  const arrow = DRAW_ARROW.exec(trimmed)
  if (arrow?.[1]) {
    const query = clean(arrow[1])
    if (query.length >= 2) return { kind: 'draw', shape: 'arrow', query }
  }
  const draw = DRAW.exec(trimmed)
  if (draw?.[1] && draw[2]) {
    const shape = draw[1].toLowerCase() as 'arrow' | 'box' | 'circle' | 'highlight'
    const query = clean(draw[2])
    if (query.length >= 2) return { kind: 'draw', shape, query }
  }
  return null
}
