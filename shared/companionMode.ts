export const COMPANION_MODES = ['dry-run', 'background', 'drive', 'guide'] as const
export type CompanionMode = (typeof COMPANION_MODES)[number]

export function isCompanionMode(value: unknown): value is CompanionMode {
  return typeof value === 'string' && (COMPANION_MODES as readonly string[]).includes(value)
}

/** Guide never clicks, types, presses, scrolls, or opens. */
export function guideBlocks(mode: CompanionMode): boolean {
  return mode === 'guide'
}

export function dryRunOnly(mode: CompanionMode): boolean {
  return mode === 'dry-run'
}
