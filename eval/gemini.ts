/**
 * Gemini generateContent for the public laundering run. Not used by the app:
 * private mail never leaves the Mac.
 */
import { AiUnavailableError } from '../electron/services/ai'

const API = 'https://generativelanguage.googleapis.com/v1beta/models'

export interface GeminiGenerate {
  system: string
  user: string
  schema?: unknown
  maxTokens?: number
  timeoutMs?: number
  signal?: AbortSignal
}

export function geminiKey(): string {
  return (process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? '').trim()
}

export function geminiModel(): string {
  return (process.env.GEMINI_MODEL ?? 'gemini-2.5-flash').trim()
}

/**
 * Gemini wants OpenAPI-style JSON Schema (nullable, not anyOf-with-null).
 */
export function toGeminiSchema(schema: unknown): unknown {
  if (schema === null || typeof schema !== 'object') return schema
  if (Array.isArray(schema)) return schema.map(toGeminiSchema)
  const rec = schema as Record<string, unknown>
  const anyOf = rec.anyOf
  if (Array.isArray(anyOf) && anyOf.some((entry) => (entry as { type?: string }).type === 'null')) {
    const other = anyOf.find((entry) => (entry as { type?: string }).type !== 'null')
    return { ...((other && typeof other === 'object' ? toGeminiSchema(other) : {}) as object), nullable: true }
  }
  const next: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(rec)) next[key] = toGeminiSchema(value)
  return next
}

function textOf(data: {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[]
  error?: { message?: string; status?: string }
}): string {
  if (data.error?.message) throw new Error(data.error.message)
  const candidate = data.candidates?.[0]
  const text = candidate?.content?.parts?.map((part) => part.text ?? '').join('') ?? ''
  if (!text) {
    throw new Error(candidate?.finishReason ? `Gemini finished ${candidate.finishReason}` : 'Gemini returned no text')
  }
  return text
}

type Retryable = Error & { status?: number; retryAfterMs?: number }

function retryable(err: unknown): Retryable | null {
  if (err instanceof AiUnavailableError) return null
  const status = (err as { status?: number }).status
  if (status === 429 || status === 503 || status === 500) return err as Retryable
  const name = (err as { name?: string }).name ?? ''
  const message = (err as { message?: string }).message ?? ''
  // AbortSignal.timeout often never fires on a stuck undici fetch; treat
  // network/abort/timeout as a 503 so the loop backs off instead of hanging
  // the whole 400-email run on one socket.
  if (
    name === 'AbortError' ||
    name === 'TimeoutError' ||
    name === 'TypeError' ||
    /fetch failed|timeout|ECONNRESET|UND_ERR|network/i.test(message)
  ) {
    const wrapped: Retryable = new Error(message || name || 'fetch failed')
    wrapped.status = 503
    return wrapped
  }
  return null
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function once(model: string, key: string, request: GeminiGenerate, timeoutMs: number): Promise<string> {
  const controller = new AbortController()
  const extra = request.signal
  const onExtra = () => controller.abort()
  extra?.addEventListener('abort', onExtra)
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      const err: Retryable = new Error(`Gemini timeout ${timeoutMs}ms`)
      err.status = 503
      reject(err)
    }, timeoutMs)
  })
  const body: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: request.system }] },
    contents: [{ role: 'user', parts: [{ text: request.user }] }],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: request.maxTokens ?? 800,
      ...(request.schema
        ? { responseMimeType: 'application/json', responseSchema: toGeminiSchema(request.schema) }
        : {})
    }
  }
  try {
    const pending = fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal: controller.signal
    })
    // Timeout abort leaves `pending` rejected later; swallow so it isn't unhandled.
    void pending.catch(() => undefined)
    const response = await Promise.race([pending, timeout])
    const bodyP = response.json()
    void bodyP.catch(() => undefined)
    const payload = (await Promise.race([bodyP, timeout])) as Parameters<typeof textOf>[0]
    if (response.status === 401 || response.status === 403) {
      throw new AiUnavailableError(`Gemini rejected the key (${response.status}). Check GEMINI_API_KEY in .env.`)
    }
    if (response.status === 429 || response.status === 503 || response.status === 500) {
      const retryAfter = Number(response.headers.get('retry-after'))
      const err: Retryable = new Error(`Gemini ${response.status}`)
      err.status = response.status
      err.retryAfterMs =
        Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 300_000) : 60_000
      throw err
    }
    if (!response.ok) {
      throw new Error(`Gemini ${response.status}: ${payload.error?.message ?? JSON.stringify(payload).slice(0, 300)}`)
    }
    return textOf(payload)
  } finally {
    if (timer !== undefined) clearTimeout(timer)
    extra?.removeEventListener('abort', onExtra)
  }
}

const ATTEMPTS = 20

export async function geminiGenerate(request: GeminiGenerate): Promise<{ content: string; model: string; ms: number }> {
  const key = geminiKey()
  if (!key) throw new AiUnavailableError('No GEMINI_API_KEY in .env')
  const model = geminiModel()
  const timeoutMs = request.timeoutMs ?? 45_000
  const started = performance.now()
  let last: unknown
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    try {
      const content = await once(model, key, request, timeoutMs)
      // Stay under free-tier RPM so the rest of the 400 don't 429-storm.
      await sleep(8_000)
      return { content, model, ms: Math.round(performance.now() - started) }
    } catch (err) {
      last = err
      if (err instanceof AiUnavailableError) throw err
      const retry = retryable(err)
      if (!retry || attempt === ATTEMPTS - 1) throw retry ?? err
      const wait = Math.min(300_000, Math.max(retry.retryAfterMs ?? 0, 30_000 * (attempt + 1)))
      const label = retry.status ?? retry.message
      // Newline so a redirected log shows activity (progress uses \r).
      console.error(`  gemini ${label} attempt ${attempt + 1}/${ATTEMPTS}, wait ${Math.round(wait / 1000)}s`)
      await sleep(wait)
    }
  }
  throw last
}
