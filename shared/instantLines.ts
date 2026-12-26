import type { CommandLine } from './commandLine'
import { scrollDy, type InstantIntent } from './instant'

/** Instant matches become the same one-command-per-line form the planner writes. */
export function instantToCommands(intent: InstantIntent, frameHeight = 900): CommandLine[] {
  if (intent.kind === 'open') return [{ verb: 'open', target: intent.text }]
  if (intent.kind === 'scroll' || intent.kind === 'repeat') {
    return [{ verb: 'scroll', dy: scrollDy(intent, frameHeight) }]
  }
  if (intent.kind === 'press') return [{ verb: 'press', keys: intent.keys }]
  if (intent.kind === 'click') {
    return [{ verb: 'click', x: null, y: null, button: intent.button, count: intent.count }]
  }
  return [{ verb: 'type', text: intent.text }]
}

export function describeCommand(command: CommandLine): string {
  if (command.verb === 'open') return `open ${command.target}`
  if (command.verb === 'scroll') return command.dy < 0 ? 'scroll up' : 'scroll down'
  if (command.verb === 'press') return `press ${command.keys.join('+')}`
  if (command.verb === 'click') {
    const kind = command.count > 1 ? 'double-click' : command.button === 'right' ? 'right-click' : 'click'
    return command.x != null && command.y != null ? `${kind} ${command.x} ${command.y}` : kind
  }
  if (command.verb === 'type') return `type “${command.text}”`
  if (command.verb === 'point') return `point at ${command.query}`
  return command.text
}
