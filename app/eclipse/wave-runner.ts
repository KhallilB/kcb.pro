import { waveCurve, waveLanes } from './marks'
import {
  loadedWave,
  riderRail,
  riderPosition,
  reefPose,
  touchesReef,
} from './wave-items'

export type Lane = 0 | 1 | 2
export const lanes = [0, 1, 2] as const
export const laneNames = ['High', 'Middle', 'Low'] as const
export const boatX = 135

interface Gate {
  x: number
  pearl: Lane
  reefs: Lane[]
}

export const course: Gate[] = [
  { x: 239, pearl: 0, reefs: [] },
  { x: 480, pearl: 2, reefs: [1] },
  { x: 756, pearl: 1, reefs: [2] },
  { x: 1020, pearl: 2, reefs: [0] },
  { x: 1270, pearl: 1, reefs: [0] },
  { x: 1515, pearl: 0, reefs: [1] },
  { x: 1745, pearl: 2, reefs: [0, 1] },
  { x: 1980, pearl: 1, reefs: [2] },
  { x: 2205, pearl: 2, reefs: [1, 0] },
  { x: 2425, pearl: 0, reefs: [2] },
  { x: 2640, pearl: 1, reefs: [2, 0] },
  { x: 2850, pearl: 0, reefs: [2, 1] },
]

export function gateAt(index: number) {
  const pattern = course[index % course.length]
  const lap = Math.floor(index / course.length)
  return { ...pattern, index, x: pattern.x + lap * course[course.length - 1].x }
}

export function nearbyGates(index: number) {
  const first = Math.max(0, index - 1)
  return Array.from({ length: 4 }, (_, offset) => gateAt(first + offset))
}

interface RiderLanding {
  lane: Lane
  age: number
}

export const landingTicks = 16

export function landingWeight(landing: RiderLanding | null) {
  if (!landing) return 0
  const t = Math.min(
    (landing.age + 1) / 4,
    (landingTicks - landing.age) / (landingTicks - 3)
  )
  return t * t * (3 - 2 * t)
}

export function courseWaves(
  { distance, landing, gate }: Pick<Run, 'distance' | 'landing' | 'gate'>,
  stillWater: boolean,
  settle = 0
) {
  const travel = stillWater ? 0 : distance / 62 + settle
  const strength = (1 - settle) ** 2
  const nearby = nearbyGates(gate)
  return lanes.map((lane) => {
    const curve = waveCurve(waveLanes[lane], 0, travel, strength)
    const reefs =
      stillWater || !distance || !strength
        ? []
        : nearby.flatMap((gate) => {
            const x = gate.x - distance
            return x > 20 && x < 500 && gate.reefs.includes(lane) ? [x] : []
          })
    const depth =
      !stillWater && landing?.lane === lane
        ? 1.5 * strength * landingWeight(landing)
        : 0
    return loadedWave(curve, reefs, strength * Math.min(1, distance / 32), {
      x: boatX,
      depth,
    })
  })
}

export interface Run {
  distance: number
  rail: number
  landing: RiderLanding | null
  target: Lane
  gate: number
  hitLane: Lane | null
  lastCollectedGate: number | null
  score: number
  status: 'riding' | 'hit'
}

export function startRun(): Run {
  return {
    distance: 0,
    rail: 1,
    landing: null,
    target: 1,
    gate: 0,
    hitLane: null,
    lastCollectedGate: null,
    score: 0,
    status: 'riding',
  }
}

export function steer(run: Run, target: Lane): Run {
  return run.status === 'riding' ? { ...run, target } : run
}

export function stepRun(run: Run, ticks: number, stillWater = false): Run {
  for (let t = 0; t < ticks && run.status === 'riding'; t++) {
    const distance = run.distance + 2.04 + Math.min(run.score * 0.08, 2.5)
    const direction = Math.sign(run.target - run.rail)
    const rail = (Math.round(run.rail * 10) + direction) / 10
    let landing: RiderLanding | null = null
    if (!stillWater) {
      if (rail === run.target && rail !== run.rail)
        landing = { lane: run.target, age: 0 }
      else if (run.landing && run.landing.age + 1 < landingTicks) {
        landing = { lane: run.landing.lane, age: run.landing.age + 1 }
      }
    }
    run = { ...run, rail, distance, landing }
    const gate = gateAt(run.gate)
    const x = gate.x - distance
    if (x <= boatX + 72 && gate.reefs.length) {
      const tracks = courseWaves(run, stillWater).map((wave) => wave.track)
      const rider = riderPosition(tracks, rail, boatX)
      const hitLane = gate.reefs.find((lane) =>
        touchesReef(rider, reefPose(tracks[lane], x))
      )
      if (hitLane !== undefined) return { ...run, status: 'hit', hitLane }
    }
    if (x > boatX) continue
    const lane = Math.round(riderRail(rail)) as Lane
    const collected = lane === gate.pearl
    const passed = run.gate + 1
    run = {
      ...run,
      gate: passed,
      lastCollectedGate: collected ? run.gate : run.lastCollectedGate,
      score: run.score + Number(collected),
    }
  }
  return run
}

export function nextGate(run: Run, stillWater = false): Run {
  const gate = run.gate
  while (run.status === 'riding' && run.gate === gate)
    run = stepRun(run, 1, stillWater)
  return run
}

/** Units a drag must go inside a new band before it steers there. */
export const LANE_HYSTERESIS = 20

/** Lane a drag at y steers to from `from`, ignoring jitter near band edges. */
export function steerLane(y: number, from: Lane): Lane {
  const top = (l: number) => waveLanes[0].baseline - 66 + 112 * l
  const to = laneAt(y)
  if (to > from) {
    for (let l = to; l > from; l--)
      if (y >= top(l) + LANE_HYSTERESIS) return l as Lane
  } else if (to < from) {
    for (let l = to; l < from; l++)
      if (y <= top(l + 1) - LANE_HYSTERESIS) return l as Lane
  }
  return from
}

/** Lane under a y in sea viewBox units; bands match the hit rects, clamped at the ends. */
export function laneAt(y: number): Lane {
  const lane = Math.floor((y - (waveLanes[0].baseline - 66)) / 112)
  return Math.max(0, Math.min(2, lane)) as Lane
}
