import { allowsScoreStorage, cookieValue } from '@app/eclipse/game-preference'
import { readGameCookies } from './game-cookies'

const bestKey = 'wave_best'

function parseBest(value: string | null | undefined) {
  const score = Number(value)
  return Number.isSafeInteger(score) && score > 0 ? score : 0
}

function readLocalBest() {
  try {
    return parseBest(localStorage.getItem(bestKey))
  } catch {
    return 0
  }
}

export function savedBest() {
  const cookies = readGameCookies()
  if (!allowsScoreStorage(cookies)) return 0
  return Math.max(readLocalBest(), parseBest(cookieValue(cookies, bestKey)))
}

export function rememberBest(score: number) {
  const cookies = readGameCookies()
  if (!allowsScoreStorage(cookies)) return Math.max(score, 0)

  const stored = readLocalBest()
  const legacy = parseBest(cookieValue(cookies, bestKey))
  const best = Math.max(score, stored, legacy)
  try {
    if (best > stored) localStorage.setItem(bestKey, String(best))
    if (legacy > 0) {
      const secure = location.protocol === 'https:' ? '; Secure' : ''
      document.cookie = `${bestKey}=; Path=/work/waveboard; SameSite=Lax; Max-Age=0${secure}`
    }
  } catch {
    /* Play stays available when the browser blocks storage. */
  }
  return best
}
