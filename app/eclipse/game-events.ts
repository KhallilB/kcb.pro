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
] as const
export type GameEvent = (typeof gameEvents)[number]
