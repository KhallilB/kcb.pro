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

export function startGesture(spec: GestureSpec, first: Sample): Gesture {
  const { axis, slop } = spec
  const samples: Sample[] = [first]
  let state: GestureState = { kind: 'undecided' }
  let progress = 0

  const raw = (s: Sample) => rawProgress(spec, first, s)

  function velocity(end: number): number {
    const recent = samples.filter((s) => s.t >= end - WINDOW_MS && s.t <= end)
    if (recent.length < 2) return 0
    // Least-squares slope of progress against seconds.
    const n = recent.length
    const ts = recent.map((s) => s.t / 1000)
    const ps = recent.map(raw)
    const mt = ts.reduce((a, b) => a + b, 0) / n
    const mp = ps.reduce((a, b) => a + b, 0) / n
    let num = 0
    let den = 0
    for (let i = 0; i < n; i++) {
      num += (ts[i] - mt) * (ps[i] - mp)
      den += (ts[i] - mt) ** 2
    }
    return den === 0 ? 0 : num / den
  }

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

// Slope DRIFT at 0, asymptote at limit.
export function rubberBand(offset: number, limit: number): number {
  if (limit <= 0) return 0
  return (
    Math.sign(offset) *
    limit *
    (1 - 1 / (1 + (DRIFT * Math.abs(offset)) / limit))
  )
}
