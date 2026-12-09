import { expect, test } from 'vitest'
import { GLYPHS, MARKS, PHASE_GLYPHS, posed } from './marks'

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

test('the viewfinder frame travels and the frames fill in turn', () => {
  expect(posed(MARKS.viewfinder, 1)[1]).toMatchObject({ x: 268, y: 164, f: 1 })
  const half = posed(MARKS.frames, 0.5).map((p) => p.f as number)
  expect(half[0]).toBeGreaterThan(half[1])
  expect(half[1]).toBeGreaterThan(half[2])
  expect(posed(MARKS.frames, 1).map((p) => p.f)).toEqual([1, 1, 1])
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

test('phase glyphs reach their named poses', () => {
  const { try: target, watch, look, read } = PHASE_GLYPHS
  expect(posed(target, 0).map((p) => p.r)).toEqual([8.5, 2.2])
  expect(posed(target, 1).map((p) => p.r)).toEqual([6.6, 3.5])
  expect(posed(watch, 1).slice(1)).toEqual([
    { x1: 15.5, y1: 6.5, x2: 15.5, y2: 17.5 },
    { x1: 15.5, y1: 17.5, x2: 15.5, y2: 6.5 },
  ])
  expect(posed(look, 1).map(({ x, y }) => [x, y])).toEqual([
    [2.5, 8.5],
    [5.5, 3.5],
  ])
  expect(posed(read, 1).map((p) => p.x2)).toEqual([19.5, 19.5, 19.5])
  for (const glyph of Object.values(PHASE_GLYPHS)) {
    expect(glyph).toMatchObject({ grid: [24, 24], weight: 2.25, round: true })
    expect(glyph.parts.length).toBeLessThanOrEqual(5)
  }
})
