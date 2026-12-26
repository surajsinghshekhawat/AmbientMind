export interface WorkflowStep {
  kind: 'press' | 'type' | 'scroll' | 'open'
  query?: string
  text?: string
  dy?: number
  name?: string
}

export interface MemoryWorkflow {
  id: string
  name: string
  steps: WorkflowStep[]
}

export function parseWorkflowSteps(raw: unknown): WorkflowStep[] {
  if (!Array.isArray(raw)) return []
  const steps: WorkflowStep[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const kind = row.kind
    if (kind !== 'press' && kind !== 'type' && kind !== 'scroll' && kind !== 'open') continue
    const step: WorkflowStep = { kind }
    if (typeof row.query === 'string') step.query = row.query
    if (typeof row.text === 'string') step.text = row.text
    if (typeof row.dy === 'number') step.dy = row.dy
    if (typeof row.name === 'string') step.name = row.name
    steps.push(step)
  }
  return steps
}

export function matchWorkflow(utterance: string, workflows: readonly MemoryWorkflow[]): MemoryWorkflow | null {
  const needle = utterance.trim().toLowerCase().replace(/[?.!]+$/g, '')
  if (!needle) return null
  for (const workflow of workflows) {
    const name = workflow.name.trim().toLowerCase()
    if (!name) continue
    if (needle === name || needle === `run ${name}` || needle === `do ${name}`) return workflow
  }
  return null
}

/** Same sequence twice is enough to offer a named routine. */
export function shouldProposeWorkflow(previous: readonly string[], latest: readonly string[]): boolean {
  if (latest.length < 2 || previous.length !== latest.length) return false
  return previous.every((step, i) => step === latest[i])
}
