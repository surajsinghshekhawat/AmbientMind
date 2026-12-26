import { parseDrivePlanJson } from '@shared/drivePlan'
import type { DriveOp } from '@shared/desktopGate'
import { generate } from './ai'
import { DRIVE_PLAN_SCHEMA, buildDrivePlanPrompt } from '../../prompts/drive'
import { packForQuery } from './memoryStore'

export async function planDriveOps(input: {
  utterance: string
  app: string | null
  labels: string[]
}): Promise<DriveOp[] | null> {
  const prompt = buildDrivePlanPrompt({
    utterance: input.utterance,
    app: input.app,
    labels: input.labels,
    memory: packForQuery(input.utterance, '')
  })
  try {
    const result = await generate({
      purpose: 'chat',
      system: prompt.system,
      user: prompt.user,
      schema: DRIVE_PLAN_SCHEMA,
      maxTokens: 400
    })
    return parseDrivePlanJson(result.content)?.ops ?? null
  } catch {
    return null
  }
}
