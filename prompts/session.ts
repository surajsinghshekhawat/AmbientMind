export const TRUTH_SCHEMA = {
  type: 'object',
  properties: {
    lines: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          quote: { type: 'string' },
          source: { type: 'string' }
        },
        required: ['text', 'quote', 'source']
      }
    }
  },
  required: ['lines']
} as const

export const PLAN_SCHEMA = {
  type: 'object',
  properties: {
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          estimateMin: { type: 'integer' },
          dependsOn: { type: 'array', items: { type: 'string' } }
        },
        required: ['title', 'estimateMin', 'dependsOn']
      }
    }
  },
  required: ['steps']
} as const

export const TRUTH_SLICE_CHARS = 1200
export const CONSTRAINT_SLICE_CHARS = 8000
export const TRUTH_MAX_TOKENS = 1200
export const KIT_MAX_TOKENS = 900
export const CONSTRAINT_MAX_TOKENS = 800

function roleLine(role?: 'student' | 'teacher' | 'both' | null): string {
  if (role === 'teacher') {
    return ' You are helping a teacher: prefer what was asked of the class, grading queues, office hours and logistics. Do not invent grades.'
  }
  if (role === 'both') {
    return ' The user is both a student and a teacher; keep study-mode limits on student work, and use teacher logistics when the sources are about a class they run.'
  }
  return ''
}

export function buildTruthPrompt(input: {
  title: string
  deadline: string | null
  sources: { id: string; title: string; body: string }[]
  role?: 'student' | 'teacher' | 'both' | null
}): { system: string; user: string } {
  const sources = input.sources
    .map((source) => `[${source.id}] ${source.title}\n${source.body.slice(0, TRUTH_SLICE_CHARS)}`)
    .join('\n\n')
  return {
    system: `You summarise a student's work session. Study mode: state what is due, when, and what is required. Do not write the assignment, answers, code, or a finished report.
Every line must copy a short quote that appears in a source, and "source" must be that source's id. Dates stay in the source's words; do not invent a due date. If a later source changes an earlier one, say so and quote both. Unquoted claims are dropped.
Prefer lines that would cost marks if dropped: prohibitions (must not), numeric limits, required filenames, submission commands (check50, style50, submit50), and integrity or AI-use rules. Skip course-version chrome.${roleLine(input.role)}`,
    user: `Work: ${input.title}
Deadline field: ${input.deadline ?? 'none'}

Sources:
${sources || '(none)'}

Return JSON { "lines": [ { "text", "quote", "source" } ] }. At most 10 lines.`
  }
}

export const KIT_SCHEMA = {
  type: 'object',
  properties: {
    checklist: { type: 'string' },
    outline: { type: 'string' },
    skeleton: {
      type: 'object',
      properties: {
        filename: { type: 'string' },
        content: { type: 'string' }
      },
      required: ['filename', 'content']
    }
  },
  required: ['checklist', 'outline']
} as const

export const CONSTRAINT_SCHEMA = {
  type: 'object',
  properties: {
    constraints: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: ['deliverable', 'prohibition', 'limit', 'submission', 'integrity']
          },
          text: { type: 'string' },
          quote: { type: 'string' }
        },
        required: ['type', 'text', 'quote']
      }
    }
  },
  required: ['constraints']
} as const

export function buildConstraintPrompt(input: {
  title: string
  sources: { id: string; title: string; body: string }[]
}): { system: string; user: string } {
  const sources = input.sources
    .map((source) => `[${source.id}] ${source.title}\n${source.body.slice(0, CONSTRAINT_SLICE_CHARS)}`)
    .join('\n\n')
  return {
    system: `You extract mark-costing constraints from an assignment brief. Study mode: do not write the solution, answers, or working code.
Each item needs a type, a short text, and a quote copied from the brief.
Types: deliverable (what to produce), prohibition (must not / not permitted), limit (numbers, re-prompt bounds, dates), submission (filenames, folders, check50, style50, submit50), integrity (collaboration, citation, AI-tool rules).
Skip hints, walkthrough extras the spec does not require, and course-version chrome. Unquoted items are dropped.`,
    user: `Work: ${input.title}

Brief:
${sources || '(none)'}

Return JSON { "constraints": [ { "type", "text", "quote" } ] }.`
  }
}

export function formatConstraintList(
  rows: Array<{ type: string; text: string; quote: string }>
): string {
  if (rows.length === 0) return '(none extracted)'
  return rows
    .map((row) => `- [${row.type}] ${row.text}${row.quote ? ` (“${row.quote}”)` : ''}`)
    .join('\n')
}

export function buildKitPrompt(input: {
  title: string
  deadline: string | null
  truth: string
  includeSkeleton: boolean
  constraints?: string
  role?: 'student' | 'teacher' | 'both' | null
}): { system: string; user: string } {
  return {
    system: `You write a student's start kit. Study mode is required: checklist, outline, optional skeleton with TODOs. Do not write the assignment, graded answers, a complete report, or working solution code.
The checklist MUST keep every mark-costing constraint from the constraint list and from "What we know": deliverables, prohibitions (must not / not permitted), numeric limits, submission filenames and commands (check50, style50, submit50), and integrity / AI-use rules. Each of those bullets copies a short quote or a filename from those lists. Do not drop a "must not" because the kit is only a start.
Checklists are short bullets. Outlines are headings. If you include a skeleton, every section has a TODO and nothing that could be submitted as-is.${roleLine(input.role)}`,
    user: `Work: ${input.title}
Deadline: ${input.deadline ?? 'none'}
What we know:
${input.truth || '(nothing quoted yet)'}
Constraints (keep all of these in the checklist):
${input.constraints?.trim() || '(none extracted)'}
Skeleton: ${input.includeSkeleton ? 'yes, with TODOs' : 'no'}

Return JSON { "checklist", "outline"${input.includeSkeleton ? ', "skeleton": { "filename", "content" }' : ''} }. Markdown only.`
  }
}

export function buildPlanPrompt(input: {
  title: string
  deadline: string | null
  truth: string
  role?: 'student' | 'teacher' | 'both' | null
}): { system: string; user: string } {
  return {
    system: `You break student work into starting steps. Study mode: outline, research, draft, review — not the graded answers or a complete solution. Titles start with a verb. estimateMin is 15–180. dependsOn lists earlier step titles, or []. At most 5 steps.${roleLine(input.role)}`,
    user: `Work: ${input.title}
Deadline: ${input.deadline ?? 'none'}
What we know:
${input.truth || '(nothing quoted yet)'}

Return JSON { "steps": [ { "title", "estimateMin", "dependsOn" } ] }.`
  }
}
