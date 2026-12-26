import { buildAboutBlock } from './taskExtraction'

export interface ScreenExplainVars {
  userName: string
  aboutMe?: string
  windowTitle: string
  screenText: string
}

export const SCREEN_EXPLAIN_SYSTEM = `You explain what is on {userName}'s screen, using only the accessibility text from the front window.

Rules:
- Say what the window is showing, in a few short sentences
- If there is an error or warning, quote it and say what they can do
- Do not invent buttons, settings or steps that are not in the text
- Do not turn this into a task, and do not offer to click anything
- If they ask a follow-up, keep talking about this same window
{aboutBlock}`

export const SCREEN_EXPLAIN_USER = `Foreground window: {windowTitle}

--- WINDOW TEXT (read from the window) ---
{screenText}
--- END WINDOW TEXT ---`

export function buildScreenExplainPrompt(vars: ScreenExplainVars) {
  const dict: Record<string, string> = {
    userName: vars.userName,
    windowTitle: vars.windowTitle,
    screenText: vars.screenText,
    aboutBlock: buildAboutBlock(vars.userName, vars.aboutMe)
  }
  const fill = (template: string) =>
    template.replace(/\{(\w+)\}/g, (match, key: string) => dict[key] ?? match)
  return { system: fill(SCREEN_EXPLAIN_SYSTEM), user: fill(SCREEN_EXPLAIN_USER) }
}
