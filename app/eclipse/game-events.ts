export const gameEvents = [
  'open-keyboard',
  'open-pointer',
  'start-auto',
  'start-steer',
  'reef',
  'replay',
] as const
export type GameEvent = (typeof gameEvents)[number]

export function cookieValue(cookies: string, name: string) {
  return cookies
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(name + '='))
    ?.slice(name.length + 1)
}
