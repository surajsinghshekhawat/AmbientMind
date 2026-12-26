import { randomUUID } from 'node:crypto'
import { packMemory, type MemoryFact, type MemoryRole, type MemorySource } from '@shared/memory'
import { parseWorkflowSteps, shouldProposeWorkflow, type MemoryWorkflow, type WorkflowStep } from '@shared/workflows'
import { getTaskStore } from './taskStore'

interface FactRow {
  id: string
  text: string
  source: MemorySource
  created_at: string
  last_used_at: string | null
}

function now(): string {
  return new Date().toISOString()
}

export function getMemoryRole(): MemoryRole | null {
  const row = getTaskStore()
    .prepare<[], { role: MemoryRole | null }>(`SELECT role FROM memory_profile WHERE id = 1`)
    .get()
  return row?.role ?? null
}

export function setMemoryRole(role: MemoryRole | null): void {
  getTaskStore()
    .prepare(`UPDATE memory_profile SET role = ?, updated_at = ? WHERE id = 1`)
    .run(role, now())
}

export function listMemoryFacts(): MemoryFact[] {
  return getTaskStore()
    .prepare<[], FactRow>(`SELECT id, text, source, created_at, last_used_at FROM memory_facts ORDER BY created_at DESC`)
    .all()
    .map((row) => ({ id: row.id, text: row.text, source: row.source }))
}

export function rememberFact(text: string, source: MemorySource = 'user'): MemoryFact {
  const trimmed = text.trim()
  if (!trimmed) throw new Error('Nothing to remember.')
  const existing = getTaskStore()
    .prepare<[string], FactRow>(`SELECT id, text, source, created_at, last_used_at FROM memory_facts WHERE lower(text) = lower(?)`)
    .get(trimmed)
  if (existing) return { id: existing.id, text: existing.text, source: existing.source }
  const fact: MemoryFact = { id: randomUUID(), text: trimmed, source }
  getTaskStore()
    .prepare(`INSERT INTO memory_facts (id, text, source, created_at) VALUES (?, ?, ?, ?)`)
    .run(fact.id, fact.text, fact.source, now())
  return fact
}

export function forgetFacts(query: string): number {
  const needle = query.trim().toLowerCase()
  if (!needle) return 0
  const result = getTaskStore()
    .prepare(`DELETE FROM memory_facts WHERE lower(text) LIKE ?`)
    .run(`%${needle}%`)
  return Number(result.changes)
}

export function forgetFact(id: string): boolean {
  const result = getTaskStore().prepare(`DELETE FROM memory_facts WHERE id = ?`).run(id)
  return Number(result.changes) > 0
}

export function noteAppUse(name: string): void {
  const key = name.trim()
  if (!key) return
  getTaskStore()
    .prepare(
      `INSERT INTO memory_apps (name, uses, last_used_at) VALUES (?, 1, ?)
       ON CONFLICT(name) DO UPDATE SET uses = uses + 1, last_used_at = excluded.last_used_at`
    )
    .run(key, now())
}

export function packForQuery(query: string, aboutMe: string): string {
  return packMemory({
    role: getMemoryRole(),
    aboutMe,
    query,
    facts: listMemoryFacts()
  })
}

export function memorySnapshot(): { role: MemoryRole | null; facts: MemoryFact[] } {
  return { role: getMemoryRole(), facts: listMemoryFacts() }
}

interface WorkflowRow {
  id: string
  name: string
  steps: string
}

export function listWorkflows(): MemoryWorkflow[] {
  return getTaskStore()
    .prepare<[], WorkflowRow>(`SELECT id, name, steps FROM memory_workflows ORDER BY created_at DESC`)
    .all()
    .map((row) => ({ id: row.id, name: row.name, steps: parseWorkflowSteps(JSON.parse(row.steps || '[]')) }))
}

export function saveWorkflow(name: string, steps: WorkflowStep[]): MemoryWorkflow {
  const trimmed = name.trim()
  const existing = getTaskStore()
    .prepare<[string], WorkflowRow>(`SELECT id, name, steps FROM memory_workflows WHERE lower(name) = lower(?)`)
    .get(trimmed)
  const payload = JSON.stringify(steps)
  if (existing) {
    getTaskStore().prepare(`UPDATE memory_workflows SET steps = ? WHERE id = ?`).run(payload, existing.id)
    return { id: existing.id, name: existing.name, steps }
  }
  const workflow: MemoryWorkflow = { id: randomUUID(), name: trimmed, steps }
  getTaskStore()
    .prepare(`INSERT INTO memory_workflows (id, name, steps, created_at) VALUES (?, ?, ?, ?)`)
    .run(workflow.id, workflow.name, payload, now())
  return workflow
}

let recentSteps: string[] = []
let previousSequence: string[] = []

function stepFromToken(token: string): WorkflowStep | null {
  const [kind, ...rest] = token.split(':')
  const value = rest.join(':')
  if (kind === 'press') return { kind: 'press', query: value }
  if (kind === 'type') return { kind: 'type', query: value }
  if (kind === 'scroll') return { kind: 'scroll', dy: Number(value) || 3 }
  if (kind === 'open') return { kind: 'open', name: value }
  return null
}

/** Records a successful Drive step. Two identical sequences become a named workflow. */
export function noteDriveStep(token: string): { name: string; steps: WorkflowStep[] } | null {
  recentSteps = [...recentSteps, token].slice(-4)
  if (recentSteps.length < 2) return null
  if (!shouldProposeWorkflow(previousSequence, recentSteps)) {
    previousSequence = [...recentSteps]
    return null
  }
  const steps = recentSteps.map(stepFromToken).filter((step): step is WorkflowStep => Boolean(step))
  previousSequence = [...recentSteps]
  recentSteps = []
  if (steps.length < 2) return null
  const last = steps[steps.length - 1]
  const name = last?.query || last?.name || 'routine'
  return { name, steps }
}
