import type { Spring } from './spring'

export interface ScrubSink {
  active(): boolean
  move(progress: number, across?: number): void
  end(commit: boolean, velocity: number): void
}

/** A finger holds the spring: it sits where the finger puts it, with no motion of its own. */
export function follow(s: Spring, value: number): void {
  s.x = s.target = value
  s.v = 0
}

/** Hands the spring back at the finger's velocity, or lands it at once under `snap`. */
export function release(
  s: Spring,
  value: number,
  velocity: number,
  snap: boolean
): void {
  s.target = value
  s.v = snap ? 0 : velocity
  if (snap) s.x = value
}

export function pinHolds(pinned: number, routeTarget: number): boolean {
  return pinned !== routeTarget
}
