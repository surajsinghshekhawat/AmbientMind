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

export function buildTruthPrompt(input: {
  title: string
  deadline: string | null
  sources: { id: string; title: string; body: string }[]
}): { system: string; user: string } {
  const sources = input.sources
    .map((source) => `[${source.id}] ${source.title}\n${source.body.slice(0, 1200)}`)
    .join('\n\n')
  return {
    system: `You summarise a student's work session. Study mode: state what is due, when, and what is required. Do not write the assignment, answers, code, or a finished report.
Every line must copy a short quote that appears in a source, and "source" must be that source's id. Dates stay in the source's words; do not invent a due date. If a later source changes an earlier one, say so and quote both. Unquoted claims are dropped.`,
    user: `Work: ${input.title}
Deadline field: ${input.deadline ?? 'none'}

Sources:
${sources || '(none)'}

Return JSON { "lines": [ { "text", "quote", "source" } ] }. At most 6 lines.`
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

export function buildKitPrompt(input: {
  title: string
  deadline: string | null
  truth: string
  includeSkeleton: boolean
}): { system: string; user: string } {
  return {
    system: `You write a student's start kit. Study mode is required: checklist, outline, optional skeleton with TODOs. Do not write the assignment, graded answers, a complete report, or working solution code. Checklists are short bullets. Outlines are headings. If you include a skeleton, every section has a TODO and nothing that could be submitted as-is.`,
    user: `Work: ${input.title}
Deadline: ${input.deadline ?? 'none'}
What we know:
${input.truth || '(nothing quoted yet)'}
Skeleton: ${input.includeSkeleton ? 'yes, with TODOs' : 'no'}

Return JSON { "checklist", "outline"${input.includeSkeleton ? ', "skeleton": { "filename", "content" }' : ''} }. Markdown only.`
  }
}

export function buildPlanPrompt(input: {
  title: string
  deadline: string | null
  truth: string
}): { system: string; user: string } {
  return {
    system: `You break student work into starting steps. Study mode: outline, research, draft, review — not the graded answers or a complete solution. Titles start with a verb. estimateMin is 15–180. dependsOn lists earlier step titles, or []. At most 5 steps.`,
    user: `Work: ${input.title}
Deadline: ${input.deadline ?? 'none'}
What we know:
${input.truth || '(nothing quoted yet)'}

Return JSON { "steps": [ { "title", "estimateMin", "dependsOn" } ] }.`
  }
}
