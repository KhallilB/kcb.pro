import {
  allowsScoreStorage,
  gamePreferenceKey,
  parseGamePreference,
} from './game-preference'
import { bestScoreKey, parseBest } from './wave-score'

function cookieValue(cookies: string, name: string) {
  return cookies
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(name + '='))
    ?.slice(name.length + 1)
}

function expireCookie(name: string, path: string) {
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${name}=; Path=${path}; SameSite=Lax; Max-Age=0${secure}`
}

export function migrateGameCookies() {
  try {
    const cookies = document.cookie
    const legacyChoice = cookieValue(cookies, gamePreferenceKey)
    const legacyBest = cookieValue(cookies, bestScoreKey)
    if (legacyChoice === undefined && legacyBest === undefined) return

    const storedChoice = localStorage.getItem(gamePreferenceKey)
    const choice = parseGamePreference(storedChoice ?? legacyChoice)
    if (storedChoice === null && choice) {
      localStorage.setItem(gamePreferenceKey, choice)
    }
    if (legacyChoice !== undefined) expireCookie(gamePreferenceKey, '/')

    if (legacyBest !== undefined) {
      const best = parseBest(legacyBest)
      if (
        allowsScoreStorage(choice) &&
        best > parseBest(localStorage.getItem(bestScoreKey))
      ) {
        localStorage.setItem(bestScoreKey, String(best))
      }
      expireCookie(bestScoreKey, '/work/waveboard')
    }
  } catch {
    /* Leave unmigrated cookies available for a later visit. */
  }
}
