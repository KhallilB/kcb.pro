import { expect, test } from 'vitest'
import {
  boatX,
  laneAt,
  steerLane,
  courseWaves,
  course,
  nextGate,
  startRun,
  steer,
  stepRun,
} from './wave-runner'

test('every pickup adds exactly one, including consecutive catches', () => {
  let run = startRun()
  for (const [i, item] of course.entries()) {
    run = nextGate(steer(run, item.pearl))
    expect(run.score).toBe(i + 1)
  }
  expect(run.status).toBe('riding')
  const next = nextGate(steer(run, 0))
  expect(next.gate).toBe(13)
  expect(next.score).toBe(13)
})
test('open water is safe, and the first reef ends a run at its earned score', () => {
  const safe = nextGate(steer(startRun(), 2))
  expect(safe.score).toBe(0)
  expect(safe.status).toBe('riding')
  const first = nextGate(steer(startRun(), 0))
  const crash = nextGate(steer(first, 1))
  expect(crash.status).toBe('hit')
  expect(crash.score).toBe(1)
  expect(stepRun(crash, 60)).toBe(crash)
})

test('every crossing has a clear route, including the late double reefs', () => {
  expect(course.some((item) => item.reefs?.length === 2)).toBe(true)
  for (const item of course) expect(item.reefs).not.toContain(item.pearl)
})

test('steering takes time to cross between waves', () => {
  const turning = stepRun(steer(startRun(), 0), 1)
  expect(turning.rail).toBeGreaterThan(0)
  expect(turning.rail).toBeLessThan(1)
})

test('each catch adds 0.08 to the starting pace until the existing speed limit', () => {
  const first = nextGate(steer(startRun(), 0))
  const missed = nextGate(steer(startRun(), 2))
  const speed = (run: typeof first) => stepRun(run, 1).distance - run.distance
  const base = speed(startRun())
  expect(base).toBeCloseTo(2.04)
  expect(speed(first)).toBeCloseTo(base + 0.08)
  expect(speed(missed)).toBeCloseTo(base)
  const second = nextGate(steer(first, 2))
  expect(speed(second)).toBeCloseTo(base + 0.16)
  expect(speed({ ...second, score: 50 })).toBeCloseTo(base + 2.5)
})

test('a reef stops the rider on contact before their centers cross', () => {
  const crash = nextGate(steer(nextGate(steer(startRun(), 0)), 1))
  expect(crash.status).toBe('hit')
  expect(course[crash.gate].x - crash.distance).toBeGreaterThan(135 + 12)
})

test('only reaching the chosen wave makes a soft landing and steering stays live', () => {
  const crossing = stepRun(steer(startRun(), 0), 4)
  expect(crossing.landing).toBeNull()
  const redirected = stepRun(steer(crossing, 2), 8)
  expect(redirected.rail).toBeGreaterThan(1)
  expect(redirected.landing).toBeNull()
  const landed = stepRun(redirected, 9)
  expect(landed.landing?.lane).toBe(2)
  const surface = courseWaves(landed, false)
  const unloaded = courseWaves({ ...landed, landing: null }, false)
  const depth = surface[2].track.atX(boatX).y - unloaded[2].track.atX(boatX).y
  expect(depth).toBeGreaterThan(0.5)
  expect(depth).toBeLessThan(1.8)
  expect(surface[0].path).toBe(unloaded[0].path)
  expect(surface[1].path).toBe(unloaded[1].path)
  expect(stepRun(steer(landed, 0), 1).rail).toBeLessThan(landed.rail)
  expect(stepRun(landed, 16).landing).toBeNull()
  expect(stepRun(steer(startRun(), 2), 15, true).landing).toBeNull()
})

test.each([0, 2] as const)(
  'wave %i gives on the first frame of contact',
  (lane) => {
    const landed = stepRun(steer(startRun(), lane), 10)
    expect(landed.rail).toBe(lane)
    const atContact = courseWaves(landed, false)[lane].track.atX(boatX)
    const atRest = courseWaves({ ...landed, landing: null }, false)[
      lane
    ].track.atX(boatX)
    expect(atContact.y).toBeGreaterThan(atRest.y)
    expect(stepRun(steer(landed, 1), 1).rail).not.toBe(lane)
  }
)

test('laneAt maps band edges and clamps outside', () => {
  expect([11, 12, 123.9].map(laneAt)).toEqual([0, 0, 0])
  expect(laneAt(124)).toBe(1)
  expect(laneAt(235.9)).toBe(1)
  expect(laneAt(236)).toBe(2)
  expect(laneAt(400)).toBe(2)
})

test('steerLane needs 20 units inside the new band', () => {
  expect([steerLane(143, 0), steerLane(144, 0)]).toEqual([0, 1])
  expect([steerLane(105, 1), steerLane(104, 1)]).toEqual([1, 0])
  expect([steerLane(240, 0), steerLane(256, 0)]).toEqual([1, 2])
  expect([steerLane(-50, 2), steerLane(400, 0), steerLane(200, 1)]).toEqual([
    0, 2, 1,
  ])
})
