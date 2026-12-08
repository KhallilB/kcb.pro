import { describe, expect, it } from 'vitest'
import { rubberBand, startGesture, type GestureSpec, type Sample } from './gesture'

const spec = (over: Partial<GestureSpec> = {}): GestureSpec => ({
  axis: 'y',
  direction: 1,
  travel: 100,
  slop: 10,
  ...over,
})
const at = (x: number, y: number, t: number): Sample => ({ x, y, t })

/** Drags along y by `total` px over `ms`, one sample every 8 ms. */
function drag(g: ReturnType<typeof startGesture>, total: number, ms: number) {
  const n = Math.round(ms / 8)
  for (let i = 1; i <= n; i++) g.move(at(0, (total * i) / n, i * 8))
  return n * 8
}

describe('gesture recognizer', () => {
  it('stays undecided inside slop', () => {
    const g = startGesture(spec(), at(0, 0, 0))
    expect(g.move(at(6, 6, 8))).toEqual({ kind: 'undecided' })
  })

  it('locks to its axis', () => {
    const g = startGesture(spec(), at(0, 0, 0))
    expect(g.move(at(3, 20, 8)).kind).toBe('dragging')
  })

  it('rejects the other axis and stays rejected', () => {
    const g = startGesture(spec(), at(0, 0, 0))
    expect(g.move(at(20, 3, 8))).toEqual({ kind: 'rejected' })
    expect(g.move(at(0, 80, 16))).toEqual({ kind: 'rejected' })
  })

  it('slop 0 claims on the first move', () => {
    const g = startGesture(spec({ slop: 0 }), at(0, 0, 0))
    expect(g.move(at(0, 1, 8)).kind).toBe('dragging')
  })

  it('progress is clamped', () => {
    const up = startGesture(spec(), at(0, 0, 0))
    expect(up.move(at(0, 150, 8))).toEqual({ kind: 'dragging', progress: 1 })
    const back = startGesture(spec({ slop: 0 }), at(0, 0, 0))
    expect(back.move(at(0, -30, 8))).toEqual({ kind: 'dragging', progress: 0 })
  })

  it('commits past 0.35 when slow', () => {
    const g = startGesture(spec(), at(0, 0, 0))
    const t = drag(g, 40, 400)
    expect(g.release(t)).toMatchObject({ kind: 'released', commit: true })
  })

  it('cancels under 0.35 when slow', () => {
    const g = startGesture(spec(), at(0, 0, 0))
    const t = drag(g, 30, 400)
    expect(g.release(t)).toMatchObject({ kind: 'released', commit: false })
  })

  it('a flick commits early', () => {
    const g = startGesture(spec(), at(0, 0, 0))
    g.move(at(0, 11, 8))
    g.move(at(0, 12, 200))
    for (let i = 1; i <= 5; i++) g.move(at(0, 12 + 4 * i, 200 + 8 * i))
    const r = g.release(240)
    expect(r).toMatchObject({ kind: 'released', commit: true })
    if (r.kind === 'released') expect(r.velocity).toBeGreaterThan(1.5)
  })

  it('a backward flick cancels however far', () => {
    const g = startGesture(spec(), at(0, 0, 0))
    g.move(at(0, 80, 400))
    for (let i = 1; i <= 5; i++) g.move(at(0, 80 - 4 * i, 400 + 8 * i))
    expect(g.release(440)).toMatchObject({ commit: false })
  })

  it('velocity is a least-squares fit over the last 100 ms', () => {
    const g = startGesture(spec({ slop: 0 }), at(0, 0, 0))
    for (let i = 1; i <= 20; i++) g.move(at(0, i * 8, i * 8))
    const r = g.release(160)
    expect(r.kind === 'released' && r.velocity).toBeCloseTo(10, 2)
  })

  it('release without a drag is a cancel with zero velocity', () => {
    const g = startGesture(spec(), at(0, 0, 0))
    g.move(at(2, 2, 8))
    expect(g.release(16)).toEqual({
      kind: 'released',
      commit: false,
      velocity: 0,
    })
  })

  it('stays released after release', () => {
    const g = startGesture(spec(), at(0, 0, 0))
    const t = drag(g, 40, 400)
    const r = g.release(t)
    expect(g.move(at(0, 90, t + 8))).toEqual(r)
  })

  it('honours direction -1', () => {
    const g = startGesture(spec({ axis: 'x', direction: -1 }), at(0, 0, 0))
    expect(g.move(at(-25, 2, 8))).toEqual({ kind: 'dragging', progress: 0.25 })
  })
})

it('rubberBand moves a fifth at first and never reaches its limit', () => {
  expect(rubberBand(0, 60)).toBe(0)
  expect(rubberBand(1, 60)).toBeCloseTo(0.2, 2)
  expect(rubberBand(-100, 60)).toBe(-rubberBand(100, 60))
  expect(rubberBand(1e6, 60)).toBeLessThan(60)
  const steps = [0, 10, 100, 1000].map((x) => rubberBand(x, 60))
  expect(steps).toEqual([...steps].sort((a, b) => a - b))
  expect(new Set(steps).size).toBe(4)
})

it('rubberBand with no limit yet holds still', () => {
  for (const x of [0, 40, -40]) expect(rubberBand(x, 0)).toBe(0)
})
