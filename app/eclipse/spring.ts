export interface Spring {
  x: number
  v: number
  target: number
  k: number
  c: number
}

/** Spring constants from response (undamped period, s) and damping ratio (1 = no overshoot). */
export function tune(
  response: number,
  damping: number
): readonly [number, number] {
  const k = ((2 * Math.PI) / response) ** 2
  return [k, 2 * damping * Math.sqrt(k)]
}

export const TUNING = {
  navigate: tune(0.45, 1),
  press: tune(0.2, 1),
  point: tune(0.35, 0.9),
  moon: [90, 17],
  label: [120, 20],
  play: [90, 17],
  fan: [42, 13],
  intro: [14, 7.5],
  wink: [14, 7.5],
  sway: [14, 7.5],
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
