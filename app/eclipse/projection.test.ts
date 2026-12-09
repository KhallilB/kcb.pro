import { describe, expect, it } from 'vitest'
import {
  coast,
  DECELERATION,
  nearest,
  pickCorner,
  pickDetent,
} from './projection'

describe('coast', () => {
  it('matches the WWDC18 projection at the normal rate', () => {
    // (v / 1000) * d / (1 - d): 1000 px/s at 0.998 coasts 499 px.
    expect(coast(1000, DECELERATION.normal)).toBeCloseTo(499, 6)
    expect(coast(1000, DECELERATION.fast)).toBeCloseTo(99, 6)
  })

  it('keeps the sign of the velocity and is zero at rest', () => {
    expect(coast(-500, DECELERATION.normal)).toBeCloseTo(-249.5, 6)
    expect(coast(0, DECELERATION.fast)).toBe(0)
  })
})

describe('nearest', () => {
  it('returns the index of the closest target', () => {
    expect(nearest(0.45, [0.25, 0.55, 0.9])).toBe(1)
    expect(nearest(-3, [0.25, 0.55, 0.9])).toBe(0)
    expect(nearest(5, [0.25, 0.55, 0.9])).toBe(2)
  })

  it('breaks an exact tie toward the earlier target', () => {
    expect(nearest(0.5, [0, 1])).toBe(0)
  })
})

describe('pickDetent', () => {
  const detents = [200, 440, 720]

  it('a slow release settles on the nearest detent', () => {
    expect(pickDetent(300, 0, detents, DECELERATION.fast)).toBe(0)
    expect(pickDetent(340, 0, detents, DECELERATION.fast)).toBe(1)
  })

  it('a short fast flick projects to the next detent in its direction', () => {
    // 1500 px/s coasts 148.5 px at the fast rate: 230 -> 378.5, nearer 440.
    expect(pickDetent(230, 1500, detents, DECELERATION.fast)).toBe(1)
    expect(pickDetent(420, -1500, detents, DECELERATION.fast)).toBe(0)
  })

  it('a hard flick can skip a detent', () => {
    expect(pickDetent(210, 6000, detents, DECELERATION.fast)).toBe(2)
  })

  it('a projection past either end lands on the end detent', () => {
    expect(pickDetent(700, 9000, detents, DECELERATION.normal)).toBe(2)
    expect(pickDetent(210, -9000, detents, DECELERATION.normal)).toBe(0)
  })
})

describe('pickCorner', () => {
  const corners = [
    { x: 0, y: 0 },
    { x: 300, y: 0 },
    { x: 0, y: 600 },
    { x: 300, y: 600 },
  ]
  const rate = DECELERATION.normal

  it('a release at rest takes the nearest corner', () => {
    expect(pickCorner({ x: 40, y: 500 }, { x: 0, y: 0 }, corners, rate)).toBe(2)
  })

  it('a flick takes the corner it aims at, not the nearest one', () => {
    // Nearest is bottom-left; an up-right throw coasts (+499, -499).
    const at = { x: 60, y: 520 }
    expect(pickCorner(at, { x: 1000, y: -1000 }, corners, rate)).toBe(1)
  })

  it('each axis projects on its own', () => {
    // Fast sideways, still vertically: stays on its row, crosses columns.
    expect(pickCorner({ x: 40, y: 40 }, { x: 1200, y: 0 }, corners, rate)).toBe(
      1
    )
  })
})
