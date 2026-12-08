import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { gamePreferenceKey } from './game-preference'
import {
  bestScoreKey,
  kbuiBestScoreKey,
  rememberBest,
  savedBest,
} from './wave-score'

function memoryStorage() {
  const store = new Map<string, string>()
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value))
    },
    removeItem: (key: string) => {
      store.delete(key)
    },
    clear: () => {
      store.clear()
    },
  }
}

let storage: ReturnType<typeof memoryStorage>

beforeEach(() => {
  storage = memoryStorage()
  vi.stubGlobal('localStorage', storage)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('kbui_best persists only under an existing score-saving choice and never touches wave_best', () => {
  expect(savedBest(kbuiBestScoreKey)).toBe(0)
  expect(rememberBest(7, kbuiBestScoreKey)).toBe(7)
  expect(storage.getItem(kbuiBestScoreKey)).toBeNull()

  storage.setItem(gamePreferenceKey, 'scores')
  storage.setItem(bestScoreKey, '12')
  expect(rememberBest(5, kbuiBestScoreKey)).toBe(5)
  expect(storage.getItem(kbuiBestScoreKey)).toBe('5')
  expect(storage.getItem(bestScoreKey)).toBe('12')
  expect(savedBest(kbuiBestScoreKey)).toBe(5)
  expect(savedBest()).toBe(12)

  expect(rememberBest(3, kbuiBestScoreKey)).toBe(5)
  expect(storage.getItem(kbuiBestScoreKey)).toBe('5')
})

test('rememberBest and savedBest keep working when localStorage throws', () => {
  storage.setItem(gamePreferenceKey, 'share')
  vi.spyOn(storage, 'setItem').mockImplementation(() => {
    throw new DOMException('Blocked', 'SecurityError')
  })
  expect(rememberBest(9, kbuiBestScoreKey)).toBe(9)
  vi.spyOn(storage, 'getItem').mockImplementation(() => {
    throw new DOMException('Blocked', 'SecurityError')
  })
  expect(savedBest(kbuiBestScoreKey)).toBe(0)
})
