import { allowsScoreStorage, readGamePreference } from './game-preference'

export const bestScoreKey = 'wave_best'

export function parseBest(value: string | null | undefined) {
  const score = Number(value)
  return Number.isSafeInteger(score) && score > 0 ? score : 0
}

function readLocalBest() {
  try {
    return parseBest(localStorage.getItem(bestScoreKey))
  } catch {
    return 0
  }
}

export function savedBest() {
  return allowsScoreStorage(readGamePreference()) ? readLocalBest() : 0
}

export function rememberBest(score: number) {
  if (!allowsScoreStorage(readGamePreference())) return Math.max(score, 0)

  const stored = readLocalBest()
  const best = Math.max(score, stored)
  try {
    if (best > stored) localStorage.setItem(bestScoreKey, String(best))
  } catch {
    /* Keep the current best in memory when saving fails. */
  }
  return best
}
