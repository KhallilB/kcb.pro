export interface Spring {
  x: number
  v: number
  target: number
  k: number
  c: number
}

export const TUNING = {
  wipe: [70, 14],
  grow: [60, 15.5],
  moon: [90, 17],
  label: [120, 20],
  play: [90, 17],
  fan: [42, 13],
  intro: [14, 7.5],
  open: [70, 13],
  lean: [200, 27],
  wink: [14, 7.5],
  sway: [14, 7.5],
  about: [60, 15.5],
} as const

export function spring(x: number, [k, c]: readonly [number, number]): Spring {
  return { x, target: x, v: 0, k, c }
}

export function advance(
  springs: Spring[],
  seconds: number,
  snap: boolean
): boolean {
  const elapsed = Math.min(1.5, Math.max(0, seconds))
  const steps = Math.max(1, Math.ceil(elapsed * 120))
  const dt = elapsed / steps
  let moving = false
  for (const s of springs) {
    if (!snap && (s.x !== s.target || s.v !== 0)) {
      for (let i = 0; i < steps; i++) {
        s.v += (-s.k * (s.x - s.target) - s.c * s.v) * dt
        s.x += s.v * dt
      }
      if (Math.abs(s.x - s.target) >= 0.002 || Math.abs(s.v) >= 0.002) {
        moving = true
        continue
      }
    }
    s.x = s.target
    s.v = 0
  }
  return moving
}
