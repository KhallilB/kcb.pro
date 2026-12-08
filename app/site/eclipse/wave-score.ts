import { allowsScoreStorage, cookieValue } from '@app/eclipse/game-preference'
import { readGameCookies } from './game-cookies'

const year = 365 * 24 * 60 * 60
const bestCookie = 'wave_best'

function readBest(cookies: string) {
  const value = Number(cookieValue(cookies, bestCookie))
  return Number.isSafeInteger(value) && value > 0 ? value : 0
}

export function savedBest() {
  const cookies = readGameCookies()
  return allowsScoreStorage(cookies) ? readBest(cookies) : 0
}

export function rememberBest(score: number) {
  const cookies = readGameCookies()
  if (!allowsScoreStorage(cookies)) return Math.max(score, 0)

  const previous = readBest(cookies)
  if (score > previous) {
    try {
      const secure = location.protocol === 'https:' ? '; Secure' : ''
      document.cookie = `${bestCookie}=${score}; Path=/work/waveboard; SameSite=Lax; Max-Age=${year}${secure}`
    } catch {
      /* Play stays available when the browser blocks cookies. */
    }
  }
  return Math.max(score, previous)
}
