import { expect, test } from 'vitest'
import { BONE, FIELD, INK, ORDER, contrast } from './palette'
test('bone on ink is 16.58', () =>
  expect(contrast(BONE, INK)).toBeCloseTo(16.58, 2))
test.each(Object.entries(FIELD))('%s meets every threshold', (_n, f) => {
  expect(contrast(INK, f.bg)).toBeGreaterThanOrEqual(2)
  expect(contrast(f.mark, f.bg)).toBeGreaterThanOrEqual(3)
  expect(contrast(f.text, f.bg)).toBeGreaterThanOrEqual(4.5)
})
test.each([2, 3, 4, 5, 6] as const)(
  'touching fields stay 2:1 apart at %i',
  (n) => {
    ORDER[n].forEach((c, i) =>
      expect(
        contrast(FIELD[c].bg, FIELD[ORDER[n][(i + 1) % n]].bg)
      ).toBeGreaterThanOrEqual(2)
    )
    expect(new Set(ORDER[n]).size).toBe(n)
  }
)
test('two fields are ultramarine then vermilion', () =>
  expect(ORDER[2]).toEqual(['ultra', 'verm']))
