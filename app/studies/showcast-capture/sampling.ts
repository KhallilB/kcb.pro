export interface Pt {
  x: number
  y: number
}

export interface CadenceSample {
  x: number
  waitMs: number
  stalled: boolean
  pausesSoFar: number
}

export const LOOP_SECONDS = 10
const STALL_MS = 50

/** Binary-searches the latest recorded frame at or before timeS. */
export function cadenceFrameAt(
  points: readonly Pt[],
  timeS: number
): CadenceSample {
  if (points.length === 0) {
    return { x: 0, waitMs: 0, stalled: false, pausesSoFar: 0 }
  }
  const t = ((timeS % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS
  let lo = 0
  let hi = points.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (points[mid].x <= t) lo = mid
    else hi = mid - 1
  }
  let pausesSoFar = 0
  for (let i = 0; i <= lo; i++) {
    if (points[i].y > STALL_MS) pausesSoFar++
  }
  const pt = points[lo]
  return {
    x: pt.x,
    waitMs: pt.y,
    stalled: pt.y > STALL_MS,
    pausesSoFar,
  }
}

/** Returns flash-vs-click shift (ms) relative to the opening baseline. */
export function syncDeltaAt(points: readonly Pt[], timeS: number): number {
  if (points.length === 0) return 0
  const baseline = points[0].y
  let best = points[0]
  for (const pt of points) {
    if (pt.x <= timeS) best = pt
    else break
  }
  return best.y - baseline
}
