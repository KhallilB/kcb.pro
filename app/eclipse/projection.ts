export interface Point {
  x: number
  y: number
}

/** UIScrollView deceleration rates: normal coasts far, fast stops short. */
export const DECELERATION = { normal: 0.998, fast: 0.99 } as const

/** How far a release at `velocity` (units/s) coasts before stopping (WWDC18 "Designing Fluid Interfaces"). */
export function coast(velocity: number, rate: number): number {
  return ((velocity / 1000) * rate) / (1 - rate)
}

export function nearest(value: number, targets: readonly number[]): number {
  let best = 0
  for (let i = 1; i < targets.length; i++) {
    if (Math.abs(targets[i] - value) < Math.abs(targets[best] - value)) best = i
  }
  return best
}

/** The detent nearest to where the release would coast, not where it was let go. */
export function pickDetent(
  position: number,
  velocity: number,
  detents: readonly number[],
  rate: number
): number {
  return nearest(position + coast(velocity, rate), detents)
}

/** Each axis coasts on its own; the corner nearest the projected point wins. */
export function pickCorner(
  position: Point,
  velocity: Point,
  corners: readonly Point[],
  rate: number
): number {
  const x = position.x + coast(velocity.x, rate)
  const y = position.y + coast(velocity.y, rate)
  return nearest(
    0,
    corners.map((c) => Math.hypot(c.x - x, c.y - y))
  )
}
