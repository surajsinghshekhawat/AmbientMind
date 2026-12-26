import { parseCommandLines, type CommandLine } from '@shared/commandLine'
import { buildCommandPlanUser, COMMAND_PLAN_SYSTEM } from '../../prompts/commandPlan'
import { generate } from './ai'

export async function planCommandLines(input: {
  utterance: string
  mode: string
  app: string | null
  labels: string[]
}): Promise<CommandLine[] | null> {
  try {
    const result = await generate({
      purpose: 'chat',
      system: COMMAND_PLAN_SYSTEM,
      user: buildCommandPlanUser(input),
      maxTokens: 220
    })
    const lines = parseCommandLines(result.content)
    if (!lines.length) return null
    if (lines.length === 1 && lines[0]?.verb === 'say' && /not a desktop command/i.test(lines[0].text)) {
      return null
    }
    return lines
  } catch {
    return null
  }
}
