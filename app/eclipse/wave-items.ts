import { MARKS } from './marks'

type Point = { x: number; y: number }
type Sample = Point & { angle: number; distance: number }
type Curve = { heightAt(x: number): number }

export const riderRadius = 16
const side = 32
const triangle = [
  [0, 0],
  [side, 0],
  [side / 2, (-side * Math.sqrt(3)) / 2],
]
export const reefPath =
  'M' + triangle.map((point) => point.join(' ')).join('L') + 'Z'
const degrees = 180 / Math.PI

function interpolate(a: Sample, b: Sample, t: number): Sample {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: a.angle + (b.angle - a.angle) * t,
    distance: a.distance + (b.distance - a.distance) * t,
  }
}

function ringTravelTimes(samples: Sample[]) {
  const heights = samples.map((p) => p.y - riderRadius * Math.cos(p.angle))
  const midHeight = (Math.max(...heights) + Math.min(...heights)) / 2
  const times = [0]
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i]
    const drop = (heights[i - 1] + heights[i]) / 2 - midHeight
    // Rolling energy trades elevation for speed, with a gentle cap for steering.
    const speed = Math.sqrt(1 + Math.max(-0.24, Math.min(0.24, drop / 150)))
    const arc = b.distance - a.distance + riderRadius * (b.angle - a.angle)
    times.push(times[i - 1] + arc / speed)
  }
  return times
}

export function waveTrack(curve: Curve) {
  const samples: Sample[] = []
  const radius = MARKS.wave.weight / 2
  for (let x = 20; x <= 500; x += 8) {
    const lo = Math.max(20, x - 0.5),
      hi = Math.min(500, x + 0.5)
    const angle = Math.atan2(curve.heightAt(hi) - curve.heightAt(lo), hi - lo)
    const sx = x + radius * Math.sin(angle)
    const sy = curve.heightAt(x) - radius * Math.cos(angle)
    const prev = samples.at(-1)
    const distance = prev
      ? prev.distance + Math.hypot(sx - prev.x, sy - prev.y)
      : 0
    samples.push({ x: sx, y: sy, angle, distance })
  }
  let times: number[] | undefined
  return {
    rollingX(x: number, crossing: number) {
      times ??= ringTravelTimes(samples)
      const anchor = (crossing - 20) / 8
      const i = Math.floor(anchor)
      const crossingTime = times[i] + (times[i + 1] - times[i]) * (anchor - i)
      const time = crossingTime + x - crossing
      const next = times.findIndex((value) => value >= time)
      const j = next < 0 ? times.length - 2 : Math.max(0, next - 1)
      return 20 + 8 * (j + (time - times[j]) / (times[j + 1] - times[j]))
    },
    atX(x: number) {
      const pos = (x - 20) / 8
      const i = Math.max(0, Math.min(samples.length - 2, Math.floor(pos)))
      return interpolate(samples[i], samples[i + 1], pos - i)
    },
    atDistance(s: number) {
      const next = samples.findIndex((p) => p.distance >= s)
      const i = next < 0 ? samples.length - 2 : Math.max(0, next - 1)
      const a = samples[i],
        b = samples[i + 1]
      return interpolate(a, b, (s - a.distance) / (b.distance - a.distance))
    },
  }
}

type Track = ReturnType<typeof waveTrack>

export function ringPose(track: Track, x: number) {
  const p = track.atX(x)
  return {
    x: p.x + riderRadius * Math.sin(p.angle),
    y: p.y - riderRadius * Math.cos(p.angle),
    rotation: (p.distance / riderRadius + p.angle) * degrees,
  }
}

export function riderRail(rail: number) {
  const lift = Math.sin(Math.PI * (rail - Math.floor(rail)))
  return rail - 0.055 * lift * lift
}

export function riderPosition(tracks: Track[], rail: number, x: number): Point {
  const a = ringPose(tracks[Math.floor(rail)], x)
  const b = ringPose(tracks[Math.ceil(rail)], x)
  const t = riderRail(rail) - Math.floor(rail)
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

export function reefPose(track: Track, x: number) {
  const distance = track.atX(x).distance
  const start = Math.ceil(distance / side) * side
  const phase = (start - distance) / side
  // Each landing sheds angular speed before the next corner takes the load.
  const tip = phase * (0.36 + 0.64 * phase)
  const foot = start - side / 2
  const pivot = track.atDistance(foot)
  const before = track.atDistance(foot + side)
  const after = track.atDistance(foot - side)
  const slopeBefore = Math.atan2(before.y - pivot.y, before.x - pivot.x)
  const slopeAfter = Math.atan2(pivot.y - after.y, pivot.x - after.x)
  return {
    phase,
    x: pivot.x,
    y: pivot.y,
    rotation:
      slopeBefore * degrees +
      tip * ((slopeAfter - slopeBefore) * degrees - 120),
  }
}

function surfacePath(heightAt: Curve['heightAt']) {
  const point = (x: number, y: number) => `${x.toFixed(2)},${y.toFixed(2)}`
  const slope = (x: number) => {
    const lo = Math.max(20, x - 0.5),
      hi = Math.min(500, x + 0.5)
    return (heightAt(hi) - heightAt(lo)) / (hi - lo)
  }
  const step = 16
  let y = heightAt(20),
    tangent = slope(20)
  let path = 'M' + point(20, y)
  for (let x = 20; x < 500; x += step) {
    const first = point(x + step / 3, y + (tangent * step) / 3)
    y = heightAt(x + step)
    tangent = slope(x + step)
    const second = point(x + (2 * step) / 3, y - (tangent * step) / 3)
    path += `C${first} ${second} ${point(x + step, y)}`
  }
  return path
}

export function loadedWave(
  curve: Curve & { path: string },
  reefXs: number[],
  strength: number,
  riderLoad?: { x: number; depth: number }
) {
  const track = waveTrack(curve)
  const landings = reefXs.flatMap((x) => {
    const { x: center, phase } = reefPose(track, x)
    const width = Math.min(44, center - 20, 500 - center)
    if (width <= 0 || phase === 0 || phase >= 0.78 || strength === 0) return []
    const t = phase < 0.18 ? phase / 0.18 : (0.78 - phase) / 0.6
    const depth =
      3.6 * strength * Math.min(1, width / 44) ** 2 * t * t * (3 - 2 * t)
    return [{ center, width, depth }]
  })
  if (riderLoad && riderLoad.depth > 0) {
    landings.push({
      center: track.atX(riderLoad.x).x,
      width: 32,
      depth: riderLoad.depth,
    })
  }
  if (!landings.length) return { path: curve.path, track }
  function dipAt(x: number) {
    let dip = 0
    for (const { center, width, depth } of landings) {
      const offset = (x - center) / width
      if (Math.abs(offset) < 1) dip += depth * (1 - offset * offset) ** 3
    }
    return dip
  }
  const press = (p: Sample) => ({ ...p, y: p.y + dipAt(p.x) })
  return {
    path: surfacePath((x) => curve.heightAt(x) + dipAt(x)),
    track: {
      rollingX: track.rollingX,
      atX: (x: number) => press(track.atX(x)),
      atDistance: (s: number) => press(track.atDistance(s)),
    },
  }
}

export function touchesReef(dot: Point, reef: ReturnType<typeof reefPose>) {
  const a = -reef.rotation / degrees
  const dx = dot.x - reef.x,
    dy = dot.y - reef.y
  const x = dx * Math.cos(a) - dy * Math.sin(a)
  const y = dx * Math.sin(a) + dy * Math.cos(a)
  return triangle.some(([ax, ay], i) => {
    const [bx, by] = triangle[(i + 1) % 3]
    const vx = bx - ax,
      vy = by - ay
    const t = Math.max(
      0,
      Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (side * side))
    )
    return Math.hypot(x - ax - t * vx, y - ay - t * vy) <= riderRadius + 2
  })
}
