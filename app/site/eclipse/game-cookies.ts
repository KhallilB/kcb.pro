import { cookieValue, type GameEvent } from '@app/eclipse/game-events'

const year = 365 * 24 * 60 * 60

function read(name: string) {
  try {
    return cookieValue(document.cookie, name)
  } catch {
    return undefined
  }
}

export function savedBest(choice = read('game_choice')) {
  if (choice !== 'scores' && choice !== 'share') return 0
  const value = Number(read('wave_best'))
  return Number.isSafeInteger(value) && value > 0 ? value : 0
}

export function rememberBest(score: number) {
  const choice = read('game_choice')
  const previous = savedBest(choice)
  if ((choice === 'share' || choice === 'scores') && score > previous) {
    try {
      const secure = location.protocol === 'https:' ? '; Secure' : ''
      document.cookie = `wave_best=${score}; Path=/work/waveboard; SameSite=Lax; Max-Age=${year}${secure}`
    } catch {
      /* Play stays available when the browser blocks cookies. */
    }
  }
  return Math.max(score, previous)
}

export function countGame(event: GameEvent) {
  if (read('game_choice') !== 'share') return
  void fetch('/api/game-events', {
    method: 'POST',
    headers: { 'X-Game-Event': event },
    keepalive: true,
  }).catch(() => {})
}
