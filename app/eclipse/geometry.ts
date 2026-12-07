export interface Viewport {
  width: number
  height: number
}

export interface Slot {
  mid: number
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
  const a0 = tall ? Math.PI + (fiveTall ? Math.PI / 10 : 0) : Math.PI / 2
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
    const dx = -ux
    const dy = -uy
    const edge = Math.min(cx / Math.abs(dx), cy / Math.abs(dy))
    const distance = edge + r * 0.62
    const direction = Math.abs(dx) >= Math.abs(dy) ? dx : dy
    return {
      mid,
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

export function seamPath(
  { width, height }: Viewport,
  { cx, cy, a0 }: Layout,
  count: number,
  fan: number,
  peek: number[]
): string {
  if (count < 2) return ''
  const radius = width + height
  let path = ''
  for (let j = 0; j < count; j++) {
    const angle = seamAngle(a0, j, count, fan, peek)
    const x = cx + radius * Math.cos(angle)
    const y = cy + radius * Math.sin(angle)
    path += `M${cx},${cy}L${x.toFixed(1)},${y.toFixed(1)}`
  }
  return path
}

export function sectorPath(
  { width, height }: Viewport,
  { cx, cy, a0 }: Layout,
  index: number,
  count: number,
  fan: number,
  open: number,
  peek: number[]
): string {
  const start = seamAngle(a0, index, count, fan, peek)
  const end = seamAngle(a0, index + 1, count, fan, peek)
  const mid = (start + end) / 2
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

export function markBox({ cx, cy, r }: Layout, slot: Slot, peek: number) {
  const q = clamp(peek, 1.2)
  const scale = (1.2 * r * (1 + 0.05 * q)) / 520
  const distance = r * (1.12 + 0.05 * q)
  return {
    x: cx + slot.ux * distance - 260 * scale,
    y: cy + slot.uy * distance - 190 * scale,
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
