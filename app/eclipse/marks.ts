import type { GlyphId, MarkId, PhaseId } from '../portfolio/domain/types'

export type Shape = 'rect' | 'circle' | 'line' | 'path'
type Attributes = Record<string, number>

export interface Part {
  shape: Shape
  d?: string | ((progress: number) => string)
  a: Attributes
  b: Attributes
}

export interface IconDef {
  grid: [number, number]
  weight: number
  round: boolean
  parts: Part[]
}

function part(shape: Shape, a: Attributes, b: Attributes = {}): Part {
  return { shape, a, b }
}

function mark(...parts: Part[]): IconDef {
  return { grid: [520, 380], weight: 28, round: false, parts }
}

function glyph(...parts: Part[]): IconDef {
  return { grid: [24, 24], weight: 2.25, round: true, parts }
}

export const waveLanes = [
  { baseline: 78, phase: 0 },
  { baseline: 190, phase: -0.45 },
  { baseline: 302, phase: -0.9 },
]

type WaveLane = (typeof waveLanes)[number]

export function waveCurve(
  { baseline, phase }: WaveLane,
  pose = 0,
  travel = 0,
  strength = 1
) {
  const quarter = Math.PI / 2
  const angle = phase - Math.PI * pose
  // A small travelling sine rides on the original mark and cancels exactly at rest.
  const sine = 31 + 9 * pose + 3.5 * strength * (Math.cos(travel) - 1)
  const cosine = 3.5 * strength * Math.sin(travel)
  const height = (t: number) =>
    baseline + sine * Math.sin(t) + cosine * Math.cos(t)
  const tangent = (t: number) =>
    ((sine * Math.cos(t) - cosine * Math.sin(t)) * quarter) / 3
  const point = (x: number, y: number) => `${x.toFixed(2)},${y.toFixed(2)}`
  const segments: (readonly [number, number, number, number])[] = []
  let path = `M${point(20, height(angle))}`
  for (let i = 0; i < 6; i++) {
    const x = 20 + 80 * i
    const from = angle + i * quarter
    const to = from + quarter
    const start = height(from)
    const end = height(to)
    const control1 = start + tangent(from)
    const control2 = end - tangent(to)
    segments.push([start, control1, control2, end] as const)
    path += `C${point(x + 80 / 3, control1)} ${point(x + 160 / 3, control2)} ${point(x + 80, end)}`
  }
  function heightAt(x: number) {
    const position = Math.max(0, Math.min(6, (x - 20) / 80))
    const segment = Math.min(5, Math.floor(position))
    const t = position - segment
    const u = 1 - t
    const [a, b, c, d] = segments[segment]
    return u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d
  }
  return { path, heightAt }
}

function ripple(lane: WaveLane): Part {
  return {
    shape: 'path',
    d: (pose) => waveCurve(lane, pose).path,
    a: {},
    b: {},
  }
}

export const MARKS: Record<MarkId, IconDef> = {
  wave: {
    ...mark(...waveLanes.map(ripple)),
    round: true,
  },
  switch: mark(
    part('rect', { x: 14, y: 74, width: 492, height: 232, rx: 116, f: 0 }),
    part('circle', { cx: 130, cy: 190, r: 62, f: 0 }, { cx: 390, f: 1 })
  ),
  ring: mark(
    part('circle', { cx: 260, cy: 190, r: 150, f: 0 }, { r: 124, f: 1 })
  ),
  // A screen whose framed region travels and fills, as the camera follows.
  viewfinder: mark(
    part('rect', { x: 34, y: 54, width: 452, height: 272, rx: 24, f: 0 }),
    part(
      'rect',
      { x: 92, y: 112, width: 160, height: 104, rx: 8, f: 0 },
      { x: 268, y: 164, f: 1 }
    )
  ),
  // Three frames, captured one after another by the part lag.
  frames: mark(
    part(
      'rect',
      { x: 14, y: 124, width: 132, height: 132, rx: 12, f: 0 },
      { f: 1 }
    ),
    part(
      'rect',
      { x: 194, y: 124, width: 132, height: 132, rx: 12, f: 0 },
      { f: 1 }
    ),
    part(
      'rect',
      { x: 374, y: 124, width: 132, height: 132, rx: 12, f: 0 },
      { f: 1 }
    )
  ),
}

export const GLYPHS: Record<GlyphId, IconDef> = {
  email: glyph(
    part(
      'rect',
      { x: 2.5, y: 6, width: 19, height: 13.5, rx: 2.5, f: 0 },
      { y: 8.5, height: 12 }
    ),
    part('line', { x1: 3.4, y1: 7.6, x2: 12, y2: 13.6 }, { y1: 9, y2: 1.4 }),
    part('line', { x1: 20.6, y1: 7.6, x2: 12, y2: 13.6 }, { y1: 9, y2: 1.4 })
  ),
  github: glyph(
    part('line', { x1: 7, y1: 7.8, x2: 7, y2: 16.2 }),
    { shape: 'path', d: 'M17 10.8c0 4.2-10 1.6-10 5.4', a: {}, b: {} },
    part('circle', { cx: 7, cy: 5, r: 2.7, f: 0 }, { f: 1 }),
    part('circle', { cx: 17, cy: 8, r: 2.7, f: 0 }, { f: 1 }),
    part('circle', { cx: 7, cy: 19, r: 2.7, f: 0 }, { f: 1 })
  ),
  linkedin: glyph(
    part('line', { x1: 5.4, y1: 10.4, x2: 5.4, y2: 19 }),
    { shape: 'path', d: 'M11 19v-8.6m0 4c0-5.4 8-5.4 8 0V19', a: {}, b: {} },
    part('circle', { cx: 5.4, cy: 5.6, r: 1.1, f: 1 }, { cy: 3 })
  ),
  resume: glyph(
    part('rect', { x: 5, y: 2.5, width: 14, height: 19, rx: 2.5, f: 0 }),
    part('line', { x1: 8.6, y1: 8, x2: 15.4, y2: 8 }),
    part('line', { x1: 8.6, y1: 12, x2: 12, y2: 12 }, { x2: 15.4 }),
    part('line', { x1: 8.6, y1: 16, x2: 9.6, y2: 16 }, { x2: 15.4 })
  ),
}

export const PHASE_GLYPHS: Record<PhaseId, IconDef> = {
  try: glyph(
    part('circle', { cx: 12, cy: 12, r: 8.5, f: 0 }, { r: 6.6 }),
    part('circle', { cx: 12, cy: 12, r: 2.2, f: 1 }, { r: 3.5 })
  ),
  watch: glyph(
    part('line', { x1: 8.5, y1: 6.5, x2: 8.5, y2: 17.5 }),
    part(
      'line',
      { x1: 8.5, y1: 6.5, x2: 17.5, y2: 12 },
      { x1: 15.5, x2: 15.5, y2: 17.5 }
    ),
    part(
      'line',
      { x1: 8.5, y1: 17.5, x2: 17.5, y2: 12 },
      { x1: 15.5, x2: 15.5, y2: 6.5 }
    )
  ),
  look: glyph(
    part(
      'rect',
      { x: 4, y: 6, width: 16, height: 12, rx: 2.5, f: 0 },
      { x: 2.5, y: 8.5 }
    ),
    part(
      'rect',
      { x: 4, y: 6, width: 16, height: 12, rx: 2.5, f: 0 },
      { x: 5.5, y: 3.5 }
    )
  ),
  read: glyph(
    part('line', { x1: 4.5, y1: 7, x2: 19.5, y2: 7 }),
    part('line', { x1: 4.5, y1: 12, x2: 13, y2: 12 }, { x2: 19.5 }),
    part('line', { x1: 4.5, y1: 17, x2: 8, y2: 17 }, { x2: 19.5 })
  ),
}

const dimensions = new Set(['width', 'height', 'r', 'rx'])
const lag = 0.125

export function posed(
  def: IconDef,
  q: number
): Record<string, number | string>[] {
  const span = 1 + lag * (def.parts.length - 1)
  return def.parts.map(({ a, b, d }, index) => {
    const progress = Math.max(0, Math.min(1, q * span - lag * index))
    const attrs: Record<string, number | string> = {}
    if (d) attrs.d = typeof d === 'function' ? d(progress) : d
    for (const [key, from] of Object.entries(a)) {
      const to = b[key] ?? from
      const value = progress === 1 ? to : from + (to - from) * progress
      attrs[key] = dimensions.has(key) ? Math.max(0, value) : value
    }
    return attrs
  })
}
