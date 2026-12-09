export type Axis = 'x' | 'y'
export interface Sample {
  x: number
  y: number
  t: number
}
export interface GestureSpec {
  axis: Axis
  direction: 1 | -1 // sign of movement that counts as progress
  travel: number // px for progress 1
  slop: number // px before deciding; 0 claims on first move
}
export type GestureState =
  | { kind: 'undecided' }
  | { kind: 'rejected' } // wrong axis: hand the touch back
  | { kind: 'dragging'; progress: number }
  | { kind: 'released'; commit: boolean; velocity: number } // progress per second

export interface Gesture {
  move(s: Sample): GestureState
  release(t: number): GestureState
}

export const DEFAULT_SLOP = 10
export const LOCK_RATIO = 1.2
export const DRIFT = 0.2
const WINDOW_MS = 100
const COMMIT_VELOCITY = 1.5
const CANCEL_VELOCITY = -0.5
const COMMIT_DISTANCE = 0.35

/** Unclamped progress of `s` from `from`, so a flick past the end still reads as fast. */
export const rawProgress = (
  { axis, direction, travel }: GestureSpec,
  from: Sample,
  s: Sample
) => ((s[axis] - from[axis]) * direction) / travel

/** Least-squares slope, in units per second, of `v` over the `windowMs` before `end`. */
export function trailingSlope(
  points: readonly { t: number; v: number }[],
  end: number,
  windowMs = WINDOW_MS
): number {
  const recent = points.filter((p) => p.t >= end - windowMs && p.t <= end)
  if (recent.length < 2) return 0
  const n = recent.length
  const ts = recent.map((p) => p.t / 1000)
  const mt = ts.reduce((a, b) => a + b, 0) / n
  const mv = recent.reduce((a, p) => a + p.v, 0) / n
  let num = 0
  let den = 0
  for (let i = 0; i < n; i++) {
    num += (ts[i] - mt) * (recent[i].v - mv)
    den += (ts[i] - mt) ** 2
  }
  return den === 0 ? 0 : num / den
}

export function startGesture(spec: GestureSpec, first: Sample): Gesture {
  const { axis, slop } = spec
  const samples: Sample[] = [first]
  let state: GestureState = { kind: 'undecided' }
  let progress = 0

  const raw = (s: Sample) => rawProgress(spec, first, s)

  const velocity = (end: number) =>
    trailingSlope(
      samples.map((s) => ({ t: s.t, v: raw(s) })),
      end
    )

  return {
    move(s) {
      if (state.kind === 'released' || state.kind === 'rejected') return state
      samples.push(s)
      if (state.kind === 'undecided') {
        const dx = Math.abs(s.x - first.x)
        const dy = Math.abs(s.y - first.y)
        if (Math.max(dx, dy) <= slop) return state
        const along = axis === 'x' ? dx : dy
        const across = axis === 'x' ? dy : dx
        // Ambiguous diagonal: keep waiting until one axis is 1.2x the other.
        if (along >= LOCK_RATIO * across)
          state = { kind: 'dragging', progress: 0 }
        else if (across >= LOCK_RATIO * along)
          return (state = { kind: 'rejected' })
        else return state
      }
      progress = Math.min(1, Math.max(0, raw(s)))
      return (state = { kind: 'dragging', progress })
    },
    release(t) {
      if (state.kind === 'released') return state
      if (state.kind !== 'dragging') {
        return (state = { kind: 'released', commit: false, velocity: 0 })
      }
      const v = velocity(t)
      const commit =
        v > COMMIT_VELOCITY ||
        (v >= CANCEL_VELOCITY && progress > COMMIT_DISTANCE)
      return (state = { kind: 'released', commit, velocity: v })
    },
  }
}

// Slope `coefficient` at 0, asymptote at limit. iOS over-scroll is closer to 0.55.
export function rubberBand(
  offset: number,
  limit: number,
  coefficient = DRIFT
): number {
  if (limit <= 0) return 0
  return (
    Math.sign(offset) *
    limit *
    (1 - 1 / (1 + (coefficient * Math.abs(offset)) / limit))
  )
}

/** d/dx of rubberBand: scale lift velocity by it so speed stays continuous at an edge. */
export function rubberBandSlope(
  offset: number,
  limit: number,
  coefficient = DRIFT
): number {
  if (limit <= 0) return 0
  return coefficient / (1 + (coefficient * Math.abs(offset)) / limit) ** 2
}

/** Free inside [lo, hi]; past either end it rubber-bands. */
export function bandRange(
  value: number,
  lo: number,
  hi: number,
  limit: number,
  coefficient = DRIFT
): number {
  if (value < lo) return lo - rubberBand(lo - value, limit, coefficient)
  if (value > hi) return hi + rubberBand(value - hi, limit, coefficient)
  return value
}

export function bandRangeSlope(
  value: number,
  lo: number,
  hi: number,
  limit: number,
  coefficient = DRIFT
): number {
  const over = Math.max(lo - value, value - hi, 0)
  return over > 0 ? rubberBandSlope(over, limit, coefficient) : 1
}
