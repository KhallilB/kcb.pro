import { expect, test } from 'vitest'
import { spring, advance, TUNING } from './spring'
test('settles on its target and reports rest', () => {
  const s = spring(0, TUNING.open)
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
  const s = spring(0, TUNING.about)
  s.target = 1
  expect(advance([s], 1 / 60, true)).toBe(false)
  expect(s.x).toBe(1)
})
// Steps a spring from 0 to 1; reports when it last strayed 2% and its peak.
function run(tune: readonly [number, number]) {
  const s = spring(0, tune)
  s.target = 1
  let settled = 0
  let peak = 0
  for (let t = 0; t < 4; t += 1 / 240) {
    advance([s], 1 / 240, false)
    peak = Math.max(peak, s.x)
    if (Math.abs(s.x - 1) >= 0.02) settled = t
  }
  return { settled, peak }
}
test('hover answers in under 0.4 s', () => {
  expect(run(TUNING.lean).settled).toBeLessThan(0.4)
})
test.each(['wink', 'sway'] as const)(
  'idle %s eases over more than a second without overshoot',
  (name) => {
    const { settled, peak } = run(TUNING[name])
    expect(settled).toBeGreaterThan(1.2)
    expect(peak).toBeLessThanOrEqual(1.001)
  }
)
