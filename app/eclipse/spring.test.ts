import { expect, test } from 'vitest'
import { spring, advance, tune, TUNING } from './spring'
test('settles on its target and reports rest', () => {
  const s = spring(0, TUNING.navigate)
  s.target = 1
  let moving = true
  for (let i = 0; i < 400 && moving; i++) moving = advance([s], 1 / 60, false)
  expect(moving).toBe(false)
  expect(s.x).toBe(1)
  expect(s.v).toBe(0)
})
test('one late tick still makes real progress, capped at 1.5 s', () => {
  const s = spring(0, TUNING.fan)
  s.target = 1
  advance([s], 30, false)
  expect(s.x).toBeGreaterThan(0.95)
})
test('snap jumps straight to the target', () => {
  const s = spring(0, TUNING.navigate)
  s.target = 1
  expect(advance([s], 1 / 60, true)).toBe(false)
  expect(s.x).toBe(1)
})
// Steps a spring from 0 to 1; reports when it last strayed `band` and its peak.
function run(profile: readonly [number, number], band = 0.02) {
  const s = spring(0, profile)
  s.target = 1
  let settled = 0
  let peak = 0
  for (let t = 0; t < 4; t += 1 / 240) {
    advance([s], 1 / 240, false)
    peak = Math.max(peak, s.x)
    if (Math.abs(s.x - 1) >= band) settled = t
  }
  return { settled, peak }
}
test('hover answers in under 0.4 s', () => {
  expect(run(TUNING.point).settled).toBeLessThan(0.4)
})
test('tune derives stiffness and critical damping from response', () => {
  const k = (2 * Math.PI) / 0.45
  const [kk, c] = tune(0.45, 1)
  expect(kk).toBeCloseTo(k ** 2, 6)
  expect(c).toBeCloseTo(2 * Math.sqrt(k ** 2), 6)
})
test('navigate never overshoots and reaches 96% within 0.4 s', () => {
  const { settled, peak } = run(TUNING.navigate, 0.04)
  expect(peak).toBeLessThanOrEqual(1.001)
  expect(settled).toBeLessThan(0.4)
})
test('press reaches 96% within 0.2 s', () => {
  expect(run(TUNING.press, 0.04).settled).toBeLessThan(0.2)
})
test.each(['wink', 'sway'] as const)(
  'idle %s eases over more than a second without overshoot',
  (name) => {
    const { settled, peak } = run(TUNING[name])
    expect(settled).toBeGreaterThan(1.2)
    expect(peak).toBeLessThanOrEqual(1.001)
  }
)
