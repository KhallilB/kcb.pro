import { describe, expect, it } from 'vitest'
import {
  frameStats,
  releaseVelocity,
  sampleRate,
  type TraceEvent,
} from './trace-stats'

const move = (
  t: number,
  x: number,
  y = 0,
  samples?: { t: number; x: number; y: number }[]
): TraceEvent => ({
  t,
  type: 'pointermove',
  pointerType: 'touch',
  x,
  y,
  samples: samples ?? [{ t, x, y }],
})

describe('frameStats', () => {
  it('reads the display rate from the median frame gap', () => {
    const times = Array.from({ length: 121 }, (_, i) => i * (1000 / 120))
    const s = frameStats(times)
    expect(s.frames).toBe(121)
    expect(s.hz).toBe(120)
    expect(s.long).toBe(0)
  })

  it('counts frames longer than 1.5x the median as long', () => {
    const times = [0, 16.7, 33.3, 50, 100, 116.7, 133.3, 183.3]
    const s = frameStats(times)
    expect(s.hz).toBe(60)
    expect(s.long).toBe(2)
    expect(s.max).toBeCloseTo(50, 1)
  })

  it('has no rate with fewer than two frames', () => {
    expect(frameStats([5])).toEqual({
      frames: 1,
      hz: null,
      p50: null,
      p95: null,
      max: null,
      long: 0,
    })
  })
})

describe('sampleRate', () => {
  it('counts coalesced samples, so a 240 Hz digitizer shows under 120 Hz frames', () => {
    const events: TraceEvent[] = []
    for (let f = 0; f < 30; f++) {
      const t = f * (1000 / 120)
      events.push(
        move(t + 1000 / 240, f * 2 + 1, 0, [
          { t, x: f * 2, y: 0 },
          { t: t + 1000 / 240, x: f * 2 + 1, y: 0 },
        ])
      )
    }
    expect(sampleRate(events)).toBe(240)
  })

  it('ignores mouse moves and returns null without touch samples', () => {
    const mouse = { ...move(0, 0), pointerType: 'mouse' }
    expect(sampleRate([mouse, { ...mouse, t: 4 }])).toBeNull()
  })
})

describe('releaseVelocity', () => {
  it('fits the last 100 ms of touch samples before the lift, in px/s', () => {
    const events: TraceEvent[] = [
      move(0, 0),
      ...Array.from({ length: 12 }, (_, i) =>
        move(200 + i * 10, i * 5, -i * 10)
      ),
      {
        t: 320,
        type: 'pointerup',
        pointerType: 'touch',
        x: 55,
        y: -110,
        samples: [],
      },
    ]
    const v = releaseVelocity(events)!
    expect(v.x).toBeCloseTo(500, 6)
    expect(v.y).toBeCloseTo(-1000, 6)
  })

  it('is null when no touch was lifted', () => {
    expect(releaseVelocity([move(0, 0), move(10, 5)])).toBeNull()
  })
})
