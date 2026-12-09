import { clamp, type Layout, type Room } from './geometry'

interface PhaseMotion {
  wipe: number[]
  grow: number[]
  moon: number[]
  label: number
  play: number
}

export interface Motion extends PhaseMotion {
  fan: number
  faceFan?: number
  about: number
  leanX: number
  leanY: number
  open: number[]
  peek: number[]
  wink: number[]
  link: number[]
}

export interface Frame extends PhaseMotion {
  orbitOpacity: number
  discX: number
  discY: number
  discTurn: number
  plateScale: number
  rim: number
  faceOpacity: number
  markOpacity: number
  seamOpacity: number
  bioHeight: number
  bioOpacity: number
  backX: number
  backY: number
  backTurn: number
  backOpacity: number
  open: number[]
  peek: number[]
  pose: number[]
  link: number[]
  top: number | null
}

export function frame(l: Layout, m: Motion, room: Room): Frame {
  const open = m.open.map((value) => clamp(value))
  const peek = m.peek.map((value) => clamp(value, 1.6))
  const link = m.link.map((value) => clamp(value, 1.08))
  const pose = peek.map((value, i) => Math.max(clamp(value), clamp(m.wink[i])))
  const mostOpen = Math.max(0, ...open)
  const top = mostOpen > 0 ? open.indexOf(mostOpen) : null
  const direction = top === null ? undefined : l.slots[top]

  let discX = l.cx + m.leanX
  let discY = l.cy + m.leanY
  let discTurn = m.leanX / l.r
  for (const [i, slot] of l.slots.entries()) {
    discX += open[i] * slot.exitX
    discY += open[i] * slot.exitY
    discTurn += open[i] * slot.turn
  }

  const about = clamp(m.about)
  const restRim = 0.86 * l.r
  return {
    orbitOpacity: clamp(1.6 * mostOpen - 0.6),
    wipe: m.wipe.map((v) => clamp(v)),
    grow: m.grow.map((v) => clamp(v)),
    moon: m.moon.map((v) => clamp(v)),
    label: clamp(m.label),
    play: clamp(m.play),
    discX,
    discY,
    discTurn,
    plateScale: 1 + about * (room.grow - 1),
    rim: restRim + about * (room.rimOpen - restRim),
    faceOpacity: clamp(2 * (m.faceFan ?? m.fan) - 1) * (1 - clamp(2.5 * mostOpen)),
    markOpacity: clamp(1.6 * m.fan - 0.6) * (1 - mostOpen),
    seamOpacity: clamp(1.6 * m.fan - 0.6),
    bioHeight: about * room.height,
    bioOpacity: clamp((about - 0.35) / 0.65),
    backX: discX - (direction?.dx ?? 0) * 0.8 * l.r,
    backY: discY - (direction?.dy ?? 0) * 0.8 * l.r,
    backTurn: direction ? Math.atan2(direction.dy, direction.dx) : 0,
    backOpacity: mostOpen,
    open,
    peek,
    pose,
    link,
    top,
  }
}
