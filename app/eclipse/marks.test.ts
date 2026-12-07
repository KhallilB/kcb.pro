import { expect, test } from 'vitest'
import { GLYPHS, MARKS, posed } from './marks'

const icons = [...Object.values(MARKS), ...Object.values(GLYPHS)]

test('pose zero starts the last wave bar offset and hollow', () => {
  expect(posed(MARKS.wave, 0)[2]).toEqual({
    x: 234,
    y: 294,
    width: 272,
    height: 72,
    f: 0,
  })
})

test('pose one finishes the wave, switch and branch', () => {
  expect(posed(MARKS.wave, 1).map((p) => [p.x, p.f])).toEqual([
    [124, 1],
    [124, 1],
    [124, 1],
  ])
  expect(posed(MARKS.switch, 1)[1]).toMatchObject({ cx: 390, f: 1 })
  expect(
    posed(GLYPHS.github, 1)
      .filter((p) => 'f' in p)
      .map((p) => p.f)
  ).toEqual([1, 1, 1])
})

test('later parts run a beat behind', () => {
  const [first, , last] = posed(MARKS.wave, 0.5)
  expect(first.x).toBeCloseTo(82.75, 2)
  expect(last.x).toBeCloseTo(192.75, 2)
  expect(last.f).toBeCloseTo(0.375, 3)
})

test('overshoot stays exactly at the endpoint and preserves fixed attributes', () => {
  for (const def of icons) {
    for (const q of [-0.3, 0])
      expect(posed(def, q)).toEqual(def.parts.map((p) => p.a))
    for (const q of [1, 1.4])
      expect(posed(def, q)).toEqual(def.parts.map((p) => ({ ...p.a, ...p.b })))
  }
})

test('every mark and link glyph follows its grid and shape rules', () => {
  for (const def of Object.values(MARKS)) {
    expect(def).toMatchObject({ grid: [520, 380], weight: 28, round: false })
    expect(def.parts.length).toBeLessThanOrEqual(3)
    expect(
      def.parts.every((p) => p.shape === 'rect' || p.shape === 'circle')
    ).toBe(true)
  }
  for (const def of Object.values(GLYPHS)) {
    expect(def).toMatchObject({ grid: [24, 24], weight: 2.25, round: true })
    expect(def.parts.length).toBeLessThanOrEqual(5)
  }
  for (const def of icons) {
    for (const p of def.parts) {
      expect(Object.keys(p.b).every((key) => key in p.a)).toBe(true)
      if (p.shape === 'path') {
        expect(p.d).toMatch(/^M/)
        expect([p.a, p.b]).toEqual([{}, {}])
      }
    }
  }
})
