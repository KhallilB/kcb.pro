import { expect, test } from 'vitest'
import { boatX } from './wave-runner'
import {
  loadedWave,
  riderPosition,
  ringPose,
  reefPose,
  waveTrack,
} from './wave-items'

const flat = waveTrack({ heightAt: () => 0 })

test('a ring rolls one full turn per circumference without slipping', () => {
  const start = ringPose(flat, 260)
  const end = ringPose(flat, 260 - 32 * Math.PI)
  expect(end.rotation - start.rotation).toBeCloseTo(-360)
  expect(end.y).toBe(start.y)
})

test('a reef tips about one planted corner until its next corner lands', () => {
  const first = reefPose(flat, 20 + 32 * 4 - 4)
  const second = reefPose(flat, 20 + 32 * 4 - 12)
  expect(second.x).toBeCloseTo(first.x)
  expect(second.y).toBeCloseTo(first.y)
  const beforeLanding = reefPose(flat, 20 + 32 * 4 - 20)
  const landing = reefPose(flat, 20 + 32 * 4 - 28)
  expect(landing.x).toBeCloseTo(first.x)
  const lift = first.rotation - second.rotation
  const fall = beforeLanding.rotation - landing.rotation
  expect(lift).toBeGreaterThan(0)
  expect(fall).toBeGreaterThan(lift * 1.35)
})

test.each([
  [-0.22, 'downhill'],
  [0.22, 'uphill'],
] as const)(
  'ring speed changes gradually while rolling %s (%s)',
  (slope, direction) => {
    const track = waveTrack({ heightAt: (x) => slope * (x - boatX) })
    const pose = (x: number) => ringPose(track, track.rollingX(x, boatX))
    const speed = (x: number) => {
      const from = pose(x),
        to = pose(x - 2)
      return Math.hypot(from.x - to.x, from.y - to.y)
    }
    const early = speed(235),
      late = speed(85)
    expect(
      direction === 'downhill' ? late / early : early / late
    ).toBeGreaterThan(1.05)
    expect(Math.max(early, late) / Math.min(early, late)).toBeLessThan(1.25)
    expect(track.rollingX(boatX, boatX)).toBeCloseTo(boatX)
    expect(flat.rollingX(270, boatX)).toBeCloseTo(270)
  }
)

test('a reef landing dips the water at its new corner and releases it before the next tip', () => {
  const curve = { path: 'M20 0H500', heightAt: () => 0 }
  const touchdown = 20 + 32 * 6
  const at = (advance: number, strength = 1) =>
    loadedWave(curve, [touchdown - advance], strength)
  const foot = reefPose(flat, touchdown).x
  const normal = flat.atX(foot).y
  expect(at(0).track.atX(foot).y).toBe(normal)
  const landing = at(6)
  const depth = landing.track.atX(foot).y - normal
  expect(depth).toBeGreaterThan(2)
  expect(depth).toBeLessThanOrEqual(4)
  expect(landing.path).not.toBe(curve.path)
  const ringX = landing.track.rollingX(foot, boatX)
  expect(ringX).toBeCloseTo(flat.rollingX(foot, boatX))
  const ring = ringPose(landing.track, ringX)
  expect(ring.y - ringPose(flat, ringX).y).toBeCloseTo(depth)
  expect(ring.rotation).toBeCloseTo(ringPose(flat, ringX).rotation)
  expect(reefPose(landing.track, touchdown - 6).y).toBeCloseTo(normal + depth)
  for (const x of [20, foot - 60, foot + 60, 500]) {
    expect(landing.track.atX(x).y).toBe(flat.atX(x).y)
  }
  expect(at(16).track.atX(foot).y - normal).toBeLessThan(depth)
  expect(at(28).path).toBe(curve.path)
  expect(at(6, 0).path).toBe(curve.path)
  expect(loadedWave(curve, [], 1).path).toBe(curve.path)
})

test('the rider pushes off quickly going up and gains speed coming down', () => {
  const lanes = [flat, waveTrack({ heightAt: () => 100 })]
  const y = (rail: number) => riderPosition(lanes, rail, boatX).y
  const firstHalf = y(0.5) - y(0)
  const secondHalf = y(1) - y(0.5)
  expect(secondHalf - firstHalf).toBeGreaterThan(6)
  expect(firstHalf + secondHalf).toBeCloseTo(100)
})
