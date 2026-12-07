import { expect, test } from 'vitest'
import { GLYPHS, MARKS, posed } from './marks'

const icons = [...Object.values(MARKS), ...Object.values(GLYPHS)]

test('the waves begin rolling in sequence', () => {
  const still = posed(MARKS.wave, 0)
  const rising = posed(MARKS.wave, 0.05)
  expect(rising[0].d).not.toBe(still[0].d)
  expect(rising.slice(1)).toEqual(still.slice(1))
})

test('pose one finishes the switch and branch', () => {
  expect(posed(MARKS.switch, 1)[1]).toMatchObject({ cx: 390, f: 1 })
  expect(
    posed(GLYPHS.github, 1)
      .filter((p) => 'f' in p)
      .map((p) => p.f)
  ).toEqual([1, 1, 1])
})

test('overshoot stays exactly at the endpoint and preserves fixed paths', () => {
  for (const def of icons) {
    expect(posed(def, -0.3)).toEqual(posed(def, 0))
    expect(posed(def, 1.4)).toEqual(posed(def, 1))
    def.parts.forEach((part, i) => {
      expect(posed(def, 0)[i]).toMatchObject(part.a)
      expect(posed(def, 1)[i]).toMatchObject({ ...part.a, ...part.b })
      if (typeof part.d === 'string') expect(posed(def, 0.5)[i].d).toBe(part.d)
    })
  }
})

test('every mark and link glyph follows its grid and shape rules', () => {
  for (const def of Object.values(MARKS)) {
    expect(def).toMatchObject({
      grid: [520, 380],
      weight: 28,
      round: def === MARKS.wave,
    })
    expect(def.parts.length).toBeLessThanOrEqual(3)
    expect(
      def.parts.every((p) =>
        def === MARKS.wave
          ? p.shape === 'path'
          : p.shape === 'rect' || p.shape === 'circle'
      )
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
        expect(typeof p.d === 'function' ? p.d(0) : p.d).toMatch(/^M/)
        expect([p.a, p.b]).toEqual([{}, {}])
      }
    }
  }
})
