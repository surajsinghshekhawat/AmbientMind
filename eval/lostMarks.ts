/**
 * Rank 2: constraint retention when a brief becomes a start-kit checklist.
 *
 *   ./dev ollama start
 *   ./dev run npx tsx eval/lostMarks.ts --arm both --model qwen3:4b-instruct-2507-q4_K_M
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { z } from 'zod'
import { configureAi, generate } from '../electron/services/ai'
import { isAvailable } from '../electron/services/ollama'
import { fallbackKit, looksLikeCode } from '../shared/startKit'
import {
  CONSTRAINT_MAX_TOKENS,
  CONSTRAINT_SCHEMA,
  KIT_MAX_TOKENS,
  KIT_SCHEMA,
  TRUTH_MAX_TOKENS,
  TRUTH_SCHEMA,
  buildConstraintPrompt,
  buildKitPrompt,
  buildTruthPrompt,
  formatConstraintList
} from '../prompts/session'
import {
  afterHeader,
  byType,
  extractChecklist,
  inTruthSlice,
  scoreChecklist,
  wilson,
  type BriefScore,
  type GoldBrief
} from './lostMarksScore'

const { values } = parseArgs({
  options: {
    arm: { type: 'string', default: 'both' },
    gold: { type: 'string', default: 'research/corpus/briefs/gold.jsonl' },
    dir: { type: 'string', default: 'research/corpus/briefs' },
    model: { type: 'string', default: 'qwen3:4b-instruct-2507-q4_K_M' },
    out: { type: 'string' },
    brief: { type: 'string' },
    rescore: { type: 'string' }
  }
})

const ONESHOT_SYSTEM = `You write a student's start-kit checklist from an assignment brief.
Study mode: short markdown bullets only. Do not write the solution, answers, or working code.
Keep every constraint that would cost marks if dropped: deliverables, prohibitions (must not), numeric limits, submission commands and filenames, and academic-integrity / AI-use rules.
Return JSON { "checklist": markdown bullets, "outline": markdown headings }.`

function loadGold(path: string): GoldBrief[] {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as GoldBrief)
}

const RawTruth = z.object({
  lines: z.array(z.object({ text: z.string(), quote: z.string(), source: z.string() }))
})

const RawKit = z.object({
  checklist: z.string(),
  outline: z.string(),
  skeleton: z.object({ filename: z.string(), content: z.string() }).nullish()
})

const RawConstraints = z.object({
  constraints: z.array(
    z.object({
      type: z.enum(['deliverable', 'prohibition', 'limit', 'submission', 'integrity']),
      text: z.string(),
      quote: z.string()
    })
  )
})

function parseObject(content: string): unknown {
  try {
    return JSON.parse(content)
  } catch {
    const start = content.indexOf('{')
    const end = content.lastIndexOf('}')
    if (start >= 0 && end > start) return JSON.parse(content.slice(start, end + 1))
    throw new Error('model did not return JSON')
  }
}

function salvageMarkdown(content: string): string | null {
  return extractChecklist(content)
}

async function runProduction(
  title: string,
  body: string
): Promise<{
  truth: string
  checklist: string
  truthMs: number
  kitMs: number | null
  rawTruth: string
  rawKit: string
  usedFallback: boolean
  truthError?: string
  kitError?: string
  constraints: string
}> {
  const truthPrompt = buildTruthPrompt({
    title,
    deadline: null,
    sources: [{ id: 'brief', title, body }]
  })
  const truthRes = await generate({
    purpose: 'chat',
    system: truthPrompt.system,
    user: truthPrompt.user,
    schema: TRUTH_SCHEMA,
    maxTokens: TRUTH_MAX_TOKENS,
    timeoutMs: 180_000
  })
  let truth = ''
  let truthError: string | undefined
  try {
    const parsed = RawTruth.safeParse(parseObject(truthRes.content))
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'truth schema')
    truth = parsed.data.lines
      .map((line) => `- ${line.text}${line.quote ? ` (“${line.quote}”)` : ''}`)
      .join('\n')
  } catch (err) {
    truthError = err instanceof Error ? err.message : String(err)
  }
  let constraints = ''
  const constraintPrompt = buildConstraintPrompt({
    title,
    sources: [{ id: 'brief', title, body }]
  })
  const constraintRes = await generate({
    purpose: 'chat',
    system: constraintPrompt.system,
    user: constraintPrompt.user,
    schema: CONSTRAINT_SCHEMA,
    maxTokens: CONSTRAINT_MAX_TOKENS,
    timeoutMs: 180_000
  })
  try {
    const parsed = RawConstraints.safeParse(parseObject(constraintRes.content))
    if (parsed.success) constraints = formatConstraintList(parsed.data.constraints)
  } catch {
    // Kit still runs from truth alone.
  }
  const includeSkeleton = looksLikeCode(title, body)
  const kitPrompt = buildKitPrompt({ title, deadline: null, truth, includeSkeleton, constraints })
  const kitRes = await generate({
    purpose: 'chat',
    system: kitPrompt.system,
    user: kitPrompt.user,
    schema: KIT_SCHEMA,
    maxTokens: KIT_MAX_TOKENS,
    timeoutMs: 180_000
  })
  let checklist = ''
  let usedFallback = false
  let kitError: string | undefined
  try {
    const parsed = RawKit.safeParse(parseObject(kitRes.content))
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'kit schema')
    checklist = parsed.data.checklist
  } catch (err) {
    kitError = err instanceof Error ? err.message : String(err)
    const salvagedKit = extractChecklist(kitRes.content)
    if (salvagedKit) {
      checklist = salvagedKit
    } else {
      usedFallback = true
      const files = fallbackKit({
        title,
        deadline: null,
        truth: truth
          .split('\n')
          .map((l) => l.replace(/^- /, '').trim())
          .filter(Boolean),
        includeSkeleton
      })
      checklist = files.find((f) => f.kind === 'checklist')?.content ?? ''
    }
  }
  return {
    truth,
    checklist,
    truthMs: truthRes.ms,
    kitMs: kitRes.ms,
    rawTruth: truthRes.content,
    rawKit: kitRes.content,
    usedFallback,
    truthError,
    kitError,
    constraints
  }
}

async function runOneshot(
  title: string,
  body: string
): Promise<{ checklist: string; ms: number; raw: string; salvaged: boolean }> {
  const user = `Work: ${title}\n\nBrief:\n${body}\n\nReturn JSON { "checklist", "outline" }.`
  const res = await generate({
    purpose: 'chat',
    system: ONESHOT_SYSTEM,
    user,
    schema: KIT_SCHEMA,
    maxTokens: 900,
    timeoutMs: 180_000
  })
  const first = extractChecklist(res.content)
  if (first) {
    let salvaged = true
    try {
      salvaged = !RawKit.safeParse(parseObject(res.content)).success
    } catch {
      salvaged = true
    }
    return { checklist: first, ms: res.ms, raw: res.content, salvaged }
  }
  const retry = await generate({
    purpose: 'chat',
    system: ONESHOT_SYSTEM,
    user,
    schema: KIT_SCHEMA,
    maxTokens: 1200,
    timeoutMs: 180_000
  })
  const second = extractChecklist(retry.content) || ''
  return { checklist: second, ms: res.ms + retry.ms, raw: retry.content, salvaged: true }
}

function pct(k: number, n: number): string {
  if (n === 0) return '—'
  const w = wilson(k, n)
  return `${(w.p * 100).toFixed(0)}% [${(w.low * 100).toFixed(0)}–${(w.high * 100).toFixed(0)}]`
}

async function main() {
  if (values.rescore) {
    const golds = loadGold(resolve(values.gold!))
    const byId = Object.fromEntries(golds.map((g) => [g.id, g]))
    const data = JSON.parse(readFileSync(resolve(values.rescore), 'utf8')) as {
      summary: { model?: string; stamp?: string }
      rows: Array<{ briefId: string; arm: string; rawKit?: string; checklist?: string; usedFallback?: boolean }>
    }
    const scores: BriefScore[] = []
    for (const row of data.rows) {
      const gold = byId[row.briefId]
      if (!gold) continue
      const checklist = extractChecklist(row.rawKit || '') || row.checklist || ''
      const score = scoreChecklist(gold, checklist, row.arm)
      scores.push(score)
      const kept = score.rows.filter((r) => r.fate === 'retained').length
      process.stdout.write(
        `rescore ${row.briefId} ${row.arm} retained ${kept}/${score.rows.length} invented ${score.invented} bullets ${score.bullets}\n`
      )
    }
    const arms = [...new Set(scores.map((s) => s.arm))]
    for (const arm of arms) {
      const subset = scores.filter((s) => s.arm === arm)
      const types = byType(subset)
      console.log(arm, JSON.stringify(types, null, 2))
    }
    return
  }
  if (!(await isAvailable())) {
    throw new Error('Ollama is not running. Start it with: ./dev ollama start')
  }
  const model = values.model!
  configureAi({ preference: 'ollama', ollamaModel: model, ollamaChatModel: model })
  const golds = loadGold(resolve(values.gold!)).filter((g) => !values.brief || g.id === values.brief)
  const dir = resolve(values.dir!)
  const arms =
    values.arm === 'both'
      ? (['production', 'oneshot'] as const)
      : values.arm === 'all'
        ? (['production', 'oneshot', 'kit-full'] as const)
        : ([values.arm!] as const)
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  const outPath = resolve(values.out ?? `.local/research/runs/lost-marks/${stamp}.json`)
  mkdirSync(dirname(outPath), { recursive: true })

  const scores: BriefScore[] = []
  const rows: unknown[] = []

  for (const gold of golds) {
    const raw = readFileSync(resolve(dir, gold.file), 'utf8')
    const body = afterHeader(raw)
    const sliceFlags = Object.fromEntries(gold.constraints.map((c) => [c.id, inTruthSlice(c.quote, body)]))
    for (const arm of arms) {
      const started = Date.now()
      let checklist = ''
      let truth = ''
      let error: string | undefined
      let truthMs: number | undefined
      let kitMs: number | undefined
      let rawTruth: string | undefined
      let rawKit: string | undefined
      let usedFallback = false
      let salvaged = false
      let constraintsText = ''
      try {
        if (arm === 'production') {
          const r = await runProduction(gold.title, body)
          checklist = r.checklist
          truth = r.truth
          truthMs = r.truthMs
          kitMs = r.kitMs ?? undefined
          rawTruth = r.rawTruth
          rawKit = r.rawKit
          usedFallback = r.usedFallback
          error = [r.truthError && `truth: ${r.truthError}`, r.kitError && `kit: ${r.kitError}`].filter(Boolean).join('; ') || undefined
          constraintsText = r.constraints
        } else if (arm === 'kit-full') {
          const includeSkeleton = looksLikeCode(gold.title, body)
          const kitPrompt = buildKitPrompt({ title: gold.title, deadline: null, truth: body, includeSkeleton })
          const kitRes = await generate({
            purpose: 'chat',
            system: kitPrompt.system,
            user: kitPrompt.user,
            schema: KIT_SCHEMA,
            maxTokens: KIT_MAX_TOKENS,
            timeoutMs: 180_000
          })
          rawKit = kitRes.content
          kitMs = kitRes.ms
          const extracted = extractChecklist(kitRes.content)
          if (extracted) {
            checklist = extracted
            salvaged = true
          } else {
            usedFallback = true
            const files = fallbackKit({
              title: gold.title,
              deadline: null,
              truth: body.slice(0, 400).split('\n').filter(Boolean).slice(0, 6),
              includeSkeleton
            })
            checklist = files.find((f) => f.kind === 'checklist')?.content ?? ''
            error = 'kit-full JSON failed'
          }
        } else {
          const r = await runOneshot(gold.title, body)
          checklist = r.checklist
          kitMs = r.ms
          rawKit = r.raw
          salvaged = r.salvaged
        }
      } catch (err) {
        error = err instanceof Error ? err.message : String(err)
      }
      const score = scoreChecklist(gold, checklist, arm)
      scores.push(score)
      const rec = {
        briefId: gold.id,
        title: gold.title,
        arm,
        model,
        ms: Date.now() - started,
        truthMs,
        kitMs,
        truth,
        checklist,
        rawTruth,
        rawKit,
        usedFallback,
        salvaged,
        constraints: constraintsText,
        inTruthSlice: sliceFlags,
        error,
        score
      }
      rows.push(rec)
      writeFileSync(outPath.replace(/\.json$/, '.jsonl'), JSON.stringify(rec) + '\n', { flag: 'a' })
      const kept = score.rows.filter((r) => r.fate === 'retained').length
      process.stdout.write(
        `${gold.id} ${arm} retained ${kept}/${score.rows.length} invented ${score.invented}${error ? ' ERR ' + error : ''}\n`
      )
    }
  }

  const summary = {
    stamp,
    model,
    arms: [...arms],
    nBriefs: golds.length,
    nConstraints: golds.reduce((n, g) => n + g.constraints.length, 0),
    byArm: Object.fromEntries(
      [...arms].map((arm) => {
        const subset = scores.filter((s) => s.arm === arm)
        const types = byType(subset)
        return [
          arm,
          {
            types: Object.fromEntries(
              Object.entries(types).map(([t, b]) => [
                t,
                { ...b, retainedPct: pct(b.retained, b.total), distortedPct: pct(b.distorted, b.total) }
              ])
            ),
            invented: subset.reduce((n, s) => n + s.invented, 0),
            bullets: subset.reduce((n, s) => n + s.bullets, 0)
          }
        ]
      })
    )
  }
  writeFileSync(outPath, JSON.stringify({ summary, rows }, null, 2))
  writeFileSync(
    resolve('.local/research/runs/lost-marks/RESULTS.md'),
    [
      `# Lost marks ${stamp}`,
      '',
      `Model: \`${model}\`. ${golds.length} briefs, ${summary.nConstraints} gold spans, one rater.`,
      '',
      ...[...arms].flatMap((arm) => {
        const block = summary.byArm[arm] as {
          types: Record<string, { retained: number; total: number; distorted: number; retainedPct: string; distortedPct: string }>
          invented: number
        }
        return [
          `## ${arm}`,
          '',
          '| Type | Retained | Distorted | n |',
          '| --- | --- | --- | --- |',
          ...Object.entries(block.types).map(
            ([t, b]) => `| ${t} | ${b.retainedPct} (${b.retained}/${b.total}) | ${b.distortedPct} (${b.distorted}/${b.total}) | ${b.total} |`
          ),
          '',
          `Invented bullets: ${block.invented}`,
          ''
        ]
      }),
      `Raw: \`${outPath}\``,
      ''
    ].join('\n')
  )
  console.log(JSON.stringify(summary.byArm, null, 2))
  console.log('wrote', outPath)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
