export const gamePreferenceKey = 'game_choice'

type GamePreference = 'decline' | 'scores' | 'share'

export function parseGamePreference(value: string | null | undefined) {
  if (value === 'decline' || value === 'scores' || value === 'share')
    return value
}

export function readGamePreference() {
  try {
    return parseGamePreference(localStorage.getItem(gamePreferenceKey))
  } catch {
    return undefined
  }
}

export function allowsScoreStorage(choice: GamePreference | undefined) {
  return choice === 'scores' || choice === 'share'
}
