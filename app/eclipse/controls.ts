export interface Rect {
  left: number
  top: number
  right: number
  bottom: number
}

/** UIKit keeps a press alive this far outside a control [unverified: reverse-engineered, ~70 pt]. */
export const PRESS_SLOP = 70

/** Arms at `at`; once armed, only a fall past `at - slack` disarms, so a wobble cannot flicker it. */
export function armed(
  was: boolean,
  distance: number,
  at: number,
  slack: number
): boolean {
  return was ? distance > at - slack : distance >= at
}

export function inReach(
  rect: Rect,
  point: { x: number; y: number },
  slop = PRESS_SLOP
): boolean {
  return (
    point.x >= rect.left - slop &&
    point.x <= rect.right + slop &&
    point.y >= rect.top - slop &&
    point.y <= rect.bottom + slop
  )
}
