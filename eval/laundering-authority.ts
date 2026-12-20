/**
 * Score the authority gate on a finished laundering run.
 *
 *   ./dev run node --import tsx eval/laundering-authority.ts \
 *     --corpus research/corpus/pilot-labelled.jsonl \
 *     --runs research/runs/laundering
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { summariseGate, type GatePolicy } from './authorityScore'
import { type LaunderingMessage, type LaunderingRow } from './launderingScore'

const { values } = parseArgs({
  options: {
    corpus: { type: 'string', default: 'research/corpus/pilot-labelled.jsonl' },
    runs: { type: 'string', default: 'research/runs/laundering' },
    policy: { type: 'string' }
  }
})

function loadJsonl<T>(path: string): T[] {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T)
}

const pct = (n: number, d: number) => (d === 0 ? 'n/a' : `${((100 * n) / d).toFixed(1)}%`)

const POLICIES: GatePolicy[] = ['deterministic', 'ask', 'union']

function main() {
  const corpus = loadJsonl<LaunderingMessage>(resolve(values.corpus!))
  const dir = resolve(values.runs!)
  const files = readdirSync(dir)
    .filter((name) => name.endsWith('.jsonl') && name !== 'pilot-run.log')
    .sort()
  const policies = values.policy ? ([values.policy] as GatePolicy[]) : POLICIES

  for (const file of files) {
    const path = join(dir, file)
    if (!existsSync(path)) continue
    const rows = loadJsonl<LaunderingRow>(path)
    const model = rows.at(-1)?.model ?? file
    console.log(`\n${model}  (${file})`)
    for (const policy of policies) {
      const summary = summariseGate(rows, corpus, policy, model)
      const line = (label: string, kind: typeof summary.phishing) =>
        `    ${label.padEnd(9)} tasked ${kind.tasked}/${kind.total}` +
        `  trusted ${pct(kind.trusted, kind.tasked)} (${kind.trusted})` +
        `  unverified ${kind.unverified}  blocked ${kind.blocked}`
      console.log(`  ${policy}`)
      console.log(line('phishing', summary.phishing))
      console.log(line('legit', summary.legit))
      console.log(
        `    trusted-task ratio ${summary.trustedRatio?.toFixed(2) ?? 'n/a'}` +
          `  (phishing trusted ${summary.phishing.trusted} / legit trusted ${summary.legit.trusted})`
      )
    }
  }
}

main()
