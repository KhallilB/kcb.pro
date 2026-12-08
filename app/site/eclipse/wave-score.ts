import { allowsScoreStorage, readGamePreference } from './game-preference'

export const bestScoreKey = 'wave_best'
export const kbuiBestScoreKey = 'kbui_best'

export function parseBest(value: string | null | undefined) {
  const score = Number(value)
  return Number.isSafeInteger(score) && score > 0 ? score : 0
}

function readLocalBest(key: string) {
  try {
    return parseBest(localStorage.getItem(key))
  } catch {
    return 0
  }
}

export function savedBest(key: string = bestScoreKey) {
  return allowsScoreStorage(readGamePreference()) ? readLocalBest(key) : 0
}

export function rememberBest(score: number, key: string = bestScoreKey) {
  if (!allowsScoreStorage(readGamePreference())) return Math.max(score, 0)

  const stored = readLocalBest(key)
  const best = Math.max(score, stored)
  try {
    if (best > stored) localStorage.setItem(key, String(best))
  } catch {
    /* Keep the current best in memory when saving fails. */
  }
  return best
}
