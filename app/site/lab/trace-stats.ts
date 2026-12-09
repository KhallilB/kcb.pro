import { trailingSlope } from '@app/eclipse/gesture'

export interface Sample {
  t: number
  x: number
  y: number
}

/** One input event; `samples` holds its coalesced points, the digitizer's real rate. */
export interface TraceEvent extends Sample {
  type: string
  pointerType: string
  samples: Sample[]
  cancelable?: boolean
  defaultPrevented?: boolean
}

export interface FrameStats {
  frames: number
  hz: number | null
  p50: number | null
  p95: number | null
  max: number | null
  /** Frames longer than 1.5x the median: visible hitches. */
  long: number
}

const at = (sorted: number[], q: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]
const sortedGaps = (times: readonly number[]) =>
  times
    .slice(1)
    .map((t, i) => t - times[i])
    .sort((a, b) => a - b)

export function frameStats(times: readonly number[]): FrameStats {
  const sorted = sortedGaps(times)
  if (!sorted.length)
    return {
      frames: times.length,
      hz: null,
      p50: null,
      p95: null,
      max: null,
      long: 0,
    }
  const p50 = at(sorted, 0.5)
  return {
    frames: times.length,
    hz: Math.round(1000 / p50),
    p50,
    p95: at(sorted, 0.95),
    max: sorted[sorted.length - 1],
    long: sorted.filter((g) => g > 1.5 * p50).length,
  }
}

const touchMoves = (events: readonly TraceEvent[]) =>
  events.filter((e) => e.type === 'pointermove' && e.pointerType === 'touch')

/** Touch samples per second, counting coalesced points; null without touch input. */
export function sampleRate(events: readonly TraceEvent[]): number | null {
  const times = [
    ...new Set(touchMoves(events).flatMap((e) => e.samples.map((s) => s.t))),
  ].sort((a, b) => a - b)
  if (times.length < 2) return null
  return Math.round(1000 / at(sortedGaps(times), 0.5))
}

/** Finger velocity at the last touch lift, px/s, from the 100 ms before it. */
export function releaseVelocity(
  events: readonly TraceEvent[]
): { x: number; y: number } | null {
  const up = [...events]
    .reverse()
    .find((e) => e.type === 'pointerup' && e.pointerType === 'touch')
  if (!up) return null
  const samples = touchMoves(events)
    .flatMap((e) => e.samples)
    .filter((s) => s.t <= up.t)
  const of = (axis: 'x' | 'y') =>
    trailingSlope(
      samples.map((s) => ({ t: s.t, v: s[axis] })),
      up.t
    )
  return { x: of('x'), y: of('y') }
}

/** One-line readout shown after a recording stops. */
export function summarize(trace: {
  frames: readonly { t: number }[]
  events: readonly TraceEvent[]
}): string {
  const frames = frameStats(trace.frames.map((f) => f.t))
  const touch = sampleRate(trace.events)
  const lift = releaseVelocity(trace.events)
  return [
    `${frames.frames} frames`,
    `${frames.hz ?? '–'} Hz`,
    `${frames.long} long`,
    `touch ${touch ?? '–'} Hz`,
    `release ${lift ? Math.round(Math.hypot(lift.x, lift.y)) : '–'} px/s`,
  ].join(' · ')
}
