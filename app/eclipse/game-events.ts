export const gameEventPath = '/api/game-events'
export const gameEventMethod = 'POST'
export const gameEventHeader = 'X-Game-Event'

export const gameEvents = [
  'open-keyboard',
  'open-pointer',
  'start-auto',
  'start-steer',
  'reef',
  'replay',
  'switch-open-keyboard',
  'switch-open-pointer',
  'switch-clear',
  'switch-reset',
] as const
export type GameEvent = (typeof gameEvents)[number]

export function gameForEvent(event: GameEvent): 'waveboard' | 'kbui' {
  return event.startsWith('switch-') ? 'kbui' : 'waveboard'
}
