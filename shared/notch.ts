export type NotchPhase = 'hidden' | 'listening' | 'working' | 'result' | 'error'

export interface NotchState {
  phase: NotchPhase
  heard: string
  reply: string
  level: number
}

export const HIDDEN_NOTCH: NotchState = {
  phase: 'hidden',
  heard: '',
  reply: '',
  level: 0
}
