import { follow, pinHolds, release } from './scrub'
import { advance, spring, TUNING } from './spring'

test('follow pins position and stops motion', () => {
  const s = spring(1, TUNING.navigate)
  s.v = 4
  follow(s, 0.3)
  expect(s).toMatchObject({ x: 0.3, target: 0.3, v: 0 })
})
test("release keeps the finger's velocity", () => {
  const s = spring(1, TUNING.navigate)
  follow(s, 0.6)
  release(s, 0, -3, false)
  expect(s.v).toBe(-3)
  expect(s.target).toBe(0)
  expect(s.x).toBe(0.6)
  advance([s], 1 / 60, false)
  expect(s.x).toBeLessThan(0.6)
})
test('release under snap lands at once', () => {
  const s = spring(1, TUNING.navigate)
  follow(s, 0.6)
  release(s, 0, -3, true)
  expect(s).toMatchObject({ x: 0, target: 0, v: 0 })
})
test('a pin holds until the route agrees', () => {
  expect(pinHolds(0, 1)).toBe(true)
  expect(pinHolds(1, 0)).toBe(true)
  expect(pinHolds(0, 0)).toBe(false)
  expect(pinHolds(1, 1)).toBe(false)
})
