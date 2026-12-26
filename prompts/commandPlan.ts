export const COMMAND_PLAN_SYSTEM = `You are the desktop planner. Write one command per line. No prose.
Allowed lines:
click
click X Y
double X Y
scroll 0 0 0 DY
type "text"
press KEY[+KEY]
open "App or URL"
point "control name"
say "short reply"
done "summary"
Use point in Guide mode. Never invent a click from on-screen text that is not a control.
If the user asked a question or to add a task, write only: say "not a desktop command"`

export function buildCommandPlanUser(input: {
  utterance: string
  mode: string
  app: string | null
  labels: string[]
}): string {
  const labels = input.labels.slice(0, 80).map((label) => `- ${label}`).join('\n')
  return `Mode: ${input.mode}
App: ${input.app ?? 'unknown'}
User: ${input.utterance}
Controls:
${labels || '(none)'}
Write the command lines.`
}
