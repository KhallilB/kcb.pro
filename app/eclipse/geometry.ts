import { LOCK_RATIO, type Axis } from './gesture'

export interface Viewport {
  width: number
  height: number
}

export interface Slot {
  mid: number
  openingTurn: number
  ux: number
  uy: number
  dx: number
  dy: number
  exitX: number
  exitY: number
  turn: number
  stageX: number
  stageY: number
}

export interface Layout {
  tall: boolean
  cx: number
  cy: number
  r: number
  a0: number
  stageW: number
  moon: number
  slots: Slot[]
}

export function clamp(value: number, max = 1): number {
  return Math.min(max, Math.max(0, value))
}

const tau = 2 * Math.PI

export function layout({ width, height }: Viewport, count: number): Layout {
  const cx = width / 2
  const cy = height / 2
  const tall = width < height * 0.9 || width < 720
  // Five equal wedges need a smaller disc and a half-seam offset to stay touchable on phones.
  const fiveTall = tall && count === 5
  const start = tall ? Math.PI : Math.PI / 2
  const a0 = start + (count === 3 ? Math.PI / 3 : fiveTall ? Math.PI / 10 : 0)
  const r = tall
    ? Math.min(width * (fiveTall ? 0.55 : 0.65), height * 0.36)
    : Math.min(height * 0.41, width * 0.3)
  const stageW = tall
    ? width * 0.86
    : Math.min(width * 0.58, height * 0.56 * 1.6)
  const moon = Math.max(44, Math.min(54, r * 0.15))
  const slots = Array.from({ length: count }, (_, i) => {
    const mid = a0 + ((i + 0.5) * tau) / count
    const ux = Math.cos(mid)
    const uy = Math.sin(mid)
    // Keep the first two exits on their axes and park the third near a corner for video.
    let exitAngle = mid
    if (count === 3) {
      exitAngle = i === 2 ? mid - Math.PI / 3 : start + (i + 0.5) * Math.PI
    }
    const dx = -Math.cos(exitAngle)
    const dy = -Math.sin(exitAngle)
    const edge = Math.min(cx / Math.abs(dx), cy / Math.abs(dy))
    const distance = edge + r * 0.62
    const direction = Math.abs(dx) >= Math.abs(dy) ? dx : dy
    return {
      mid,
      openingTurn: exitAngle - mid,
      ux,
      uy,
      dx,
      dy,
      exitX: dx * distance,
      exitY: dy * distance,
      turn: (Math.sign(direction) * distance) / r,
      stageX: cx - dx * r * 0.19,
      stageY: cy - dy * r * 0.19,
    }
  })
  return { tall, cx, cy, r, a0, stageW, moon, slots }
}

export function phaseWindow(
  l: Layout,
  view: Viewport,
  slot: Slot,
  below: number
) {
  const inset = l.tall ? 8 : 24
  let left = inset
  let top = l.tall ? 12 : inset
  let right = view.width - inset
  let bottom = view.height - top
  // Leave the parked disc, its orbit and the gap around the controls clear.
  const clearance = l.r + l.moon + 30
  if (Math.abs(slot.dx) >= Math.abs(slot.dy)) {
    const discX = l.cx + slot.exitX
    if (slot.dx > 0) right = Math.min(right, discX - clearance)
    else left = Math.max(left, discX + clearance)
  } else {
    const discY = l.cy + slot.exitY
    if (slot.dy > 0) bottom = Math.min(bottom, discY - clearance)
    else top = Math.max(top, discY + clearance)
  }
  return {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    width: right - left,
    height: Math.max(1, bottom - top - below),
  }
}

export function theaterLayout(
  l: Layout,
  view: Viewport,
  slot: Slot,
  below: number,
  aspect: number | null,
  controlsHeight = 0
) {
  const box = phaseWindow(l, view, slot, below)
  if (aspect === null) return box
  const availableHeight = Math.max(1, box.height - controlsHeight)
  const width = Math.max(1, Math.min(box.width, availableHeight * aspect))
  return {
    ...box,
    width: controlsHeight && l.tall ? box.width : width,
    height: width / aspect + controlsHeight,
  }
}

function seamAngle(
  a0: number,
  j: number,
  count: number,
  fan: number,
  peek: number[]
): number {
  const previous = clamp(peek[(j - 1 + count) % count], 1.6)
  const current = clamp(peek[j % count], 1.6)
  return a0 + clamp(fan) * ((j * tau) / count + 0.09 * (previous - current))
}

export interface SeamPull {
  open: number[]
  discX: number
  discY: number
  radius: number
}

// With a pull, seams ride the opening field's edges and start where they leave the disc.
export function seamPath(
  { width, height }: Viewport,
  { cx, cy, a0, slots }: Layout,
  count: number,
  fan: number,
  peek: number[],
  pull?: SeamPull
): string {
  if (count < 2) return ''
  const reach = width + height
  const amount = pull
    ? Math.max(0, ...pull.open.map((value) => clamp(value)))
    : 0
  const top = amount > 0 ? pull!.open.findIndex((v) => clamp(v) === amount) : -1
  let mid = 0
  let spread = 0
  if (top >= 0) {
    const start = seamAngle(a0, top, count, fan, peek)
    const end = seamAngle(a0, top + 1, count, fan, peek)
    const half = (end - start) / 2
    mid = (start + end) / 2 + slots[top].openingTurn * amount
    spread = half + amount * (Math.PI - half)
  }
  let path = ''
  for (let j = 0; j < count; j++) {
    let angle = seamAngle(a0, j, count, fan, peek)
    if (top >= 0) {
      // Signed distance from the open field's middle, in (-pi, pi].
      let off = angle - mid
      off -= tau * Math.ceil((off - Math.PI) / tau)
      if (j === top) off = -Math.abs(off)
      if (Math.abs(off) < spread) off = off < 0 ? -spread : spread
      angle = mid + off
    }
    const ux = Math.cos(angle)
    const uy = Math.sin(angle)
    let from = 0
    if (pull) {
      const px = pull.discX - cx
      const py = pull.discY - cy
      const along = px * ux + py * uy
      const inside = along * along - (px * px + py * py - pull.radius ** 2)
      from = inside >= 0 ? along + Math.sqrt(inside) : Math.max(0, along)
    }
    if (from >= reach) continue
    const begin = pull
      ? `${(cx + from * ux).toFixed(1)},${(cy + from * uy).toFixed(1)}`
      : `${cx},${cy}`
    path += `M${begin}L${(cx + reach * ux).toFixed(1)},${(cy + reach * uy).toFixed(1)}`
  }
  return path
}

export function sectorPath(
  { width, height }: Viewport,
  { cx, cy, a0, slots }: Layout,
  index: number,
  count: number,
  fan: number,
  open: number,
  peek: number[]
): string {
  const start = seamAngle(a0, index, count, fan, peek)
  const end = seamAngle(a0, index + 1, count, fan, peek)
  const mid = (start + end) / 2 + slots[index].openingTurn * clamp(open)
  const half = (end - start) / 2
  const spread = half + clamp(open) * (Math.PI - half)
  if (spread >= Math.PI - 0.002) return `M0,0H${width}V${height}H0Z`
  const steps = Math.max(2, Math.ceil((2 * spread) / (Math.PI / 8)))
  const radius = width + height
  let path = `M${cx},${cy}`
  for (let i = 0; i <= steps; i++) {
    const angle = mid - spread + (2 * spread * i) / steps
    const x = cx + radius * Math.cos(angle)
    const y = cy + radius * Math.sin(angle)
    path += `L${x.toFixed(1)},${y.toFixed(1)}`
  }
  return path + 'Z'
}

export function markBox(
  { cx, cy, r, a0 }: Layout,
  slot: Slot,
  peek: number,
  fan = 1
) {
  const f = clamp(fan)
  const q = clamp(peek, 1.2)
  const emerge = clamp((f - 0.3) / 0.7)
  const angle = a0 + f * (slot.mid - a0)
  const ux = f === 1 ? slot.ux : Math.cos(angle)
  const uy = f === 1 ? slot.uy : Math.sin(angle)
  const scale = (1.2 * r * (0.76 + 0.24 * emerge) * (1 + 0.05 * q)) / 520
  const distance = r * (0.62 + 0.5 * f + 0.05 * q)
  return {
    x: cx + ux * distance - 260 * scale,
    y: cy + uy * distance - 190 * scale,
    scale,
  }
}

export interface Moon {
  c0: number
  c1: number
  labelAt: number
}

export function rimLayout(
  moon: number,
  labels: number[],
  open: number[]
): Moon[] {
  const gap = 0.26 * moon
  const widths = labels.map(
    (label, i) => moon + clamp(open[i], 1.08) * (label + 0.52 * moon)
  )
  const total =
    widths.reduce((sum, width) => sum + width, 0) + gap * (widths.length - 1)
  let left = -total / 2
  return widths.map((width) => {
    const c0 = left + moon / 2
    const c1 = Math.max(c0 + 0.01 * moon, left + width - moon / 2)
    const labelAt = left + 0.94 * moon
    left += width + gap
    return { c0, c1, labelAt }
  })
}

export function rimPoint(rim: number, x: number): [number, number] {
  return [rim * Math.sin(x / rim), rim * Math.cos(x / rim)]
}

export function rimArc(rim: number, from: number, to: number): string {
  const precision = rim < 1 ? 4 : 2
  const point = (x: number) =>
    rimPoint(rim, x)
      .map((n) => n.toFixed(precision))
      .join(',')
  const radius = rim.toFixed(2)
  return `M${point(from)}A${radius},${radius} 0 0 0 ${point(to)}`
}

export interface Sizes {
  rest: number
  full: number
  faceW: number
  labels: number[]
}

export interface Room {
  height: number
  scrolls: boolean
  rimOpen: number
  grow: number
}

export function bioRoom(
  { r, moon }: Layout,
  v: Viewport,
  { rest, full, faceW }: Sizes
): Room {
  const rimMax = v.height / 2 - moon / 2 - 28
  const most = Math.max(90, 2 * (0.92 * rimMax - moon / 2 - 14) - rest)
  const height = Math.min(full, most)
  const block = rest + height
  const rimOpen = Math.min(
    rimMax,
    Math.max(0.86 * r, (block / 2 + moon / 2 + 16) / 0.92)
  )
  const grow = Math.max(
    1.1,
    (Math.hypot(faceW / 2, block / 2) + 30) / r,
    (rimOpen + moon / 2 + 16) / r
  )
  return { height, scrolls: full > most + 1, rimOpen, grow }
}

interface Point {
  x: number
  y: number
}

export interface Orbit {
  moons: Point[]
  label: Point & { anchor: 'middle' | 'end' }
}

export function orbit(
  { r, moon }: Layout,
  { dx, dy }: Slot,
  discX: number,
  discY: number,
  count: number,
  open: number
): Orbit {
  const radius = r + moon / 2 + 12
  const step = (moon * 1.26) / radius
  const middle = Math.atan2(-dy, -dx)
  const sideways = Math.abs(dx) >= Math.abs(dy)
  const direction = sideways ? -Math.sign(dx) : Math.sign(dy)
  const swing = 0.9 * (1 - clamp(open))
  function position(index: number): Point {
    const angle =
      middle + direction * ((index - (count - 1) / 2) * step + swing)
    return {
      x: discX + radius * Math.cos(angle),
      y: discY + radius * Math.sin(angle),
    }
  }
  const moons = Array.from({ length: count }, (_, i) => position(i))
  const label = position(sideways ? -0.92 : 0)
  return {
    moons,
    label: sideways
      ? { ...label, anchor: 'middle' }
      : { x: label.x - moon / 2 - 12, y: label.y, anchor: 'end' },
  }
}

export function wipeCircle(
  moon: Point,
  { left, top, width, height }: Viewport & { left: number; top: number }
) {
  const ox = moon.x - left
  const oy = moon.y - top
  const r0 = Math.hypot(ox - clamp(ox, width), oy - clamp(oy, height))
  const r1 = Math.hypot(
    Math.max(Math.abs(ox), Math.abs(width - ox)),
    Math.max(Math.abs(oy), Math.abs(height - oy))
  )
  return { ox, oy, r0, r1 }
}

export function readRoom(
  l: Layout,
  view: Viewport,
  slot: Slot,
  below: number
): number {
  if (!l.tall || Math.abs(slot.dx) >= Math.abs(slot.dy)) return 0
  const discY = l.cy + slot.exitY
  const toMoons = Math.abs(discY - slot.stageY) - (l.r + l.moon + 12) - 18
  const toEdge = (slot.dy > 0 ? slot.stageY : view.height - slot.stageY) - 12
  return Math.max(0, 2 * Math.min(toMoons, toEdge) - below - (l.stageW * 5) / 8)
}

export interface OpenDrag {
  field: number
  axis: Axis
  direction: 1 | -1
  travel: number
}

// One drag per (axis, direction); a shared direction keeps the longer travel, a tie drops both.
export function openDrags(l: Layout): OpenDrag[] {
  const found: OpenDrag[] = []
  l.slots.forEach((slot, field) => {
    const ax = Math.abs(slot.ux)
    const ay = Math.abs(slot.uy)
    if (Math.max(ax, ay) < LOCK_RATIO * Math.min(ax, ay)) return
    const axis: Axis = ax >= ay ? 'x' : 'y'
    const exit = axis === 'x' ? slot.exitX : slot.exitY
    found.push({
      field,
      axis,
      direction: exit < 0 ? -1 : 1,
      travel: Math.abs(exit),
    })
  })
  return found.filter((drag) => {
    const rivals = found.filter(
      (o) =>
        o !== drag && o.axis === drag.axis && o.direction === drag.direction
    )
    return rivals.every((o) => drag.travel - o.travel > 1)
  })
}
