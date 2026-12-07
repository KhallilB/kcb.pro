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
