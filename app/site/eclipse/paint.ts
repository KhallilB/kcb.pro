import {
  bioRoom,
  clamp,
  markBox,
  orbit,
  readRoom,
  wipeCircle,
  type Orbit,
  rimArc,
  rimLayout,
  rimPoint,
  seamPath,
  sectorPath,
  theaterLayout,
  type Layout,
  type Sizes,
  type Viewport,
} from '@app/eclipse/geometry'
import { frame, type Frame, type Motion } from '@app/eclipse/frame'
import { PHASE_NAME } from '@app/eclipse/phases'
import type { PhaseId } from '@app/portfolio/domain/types'
import {
  GLYPHS,
  MARKS,
  PHASE_GLYPHS,
  posed,
  type IconDef,
} from '@app/eclipse/marks'

function part<T extends Element = HTMLElement>(
  parent: Element,
  name: string
): T {
  return parent.querySelector<T>(`[data-part="${name}"]`)!
}

function attr(node: Element, key: string, value: string | number) {
  const text = String(value)
  if (node.getAttribute(key) !== text) node.setAttribute(key, text)
}

function style(node: HTMLElement, key: string, value: string | number) {
  const text = String(value)
  if (node.style.getPropertyValue(key) !== text)
    node.style.setProperty(key, text)
}

type SceneSizes = Sizes & { below?: number[] }

export interface PhaseDisplay {
  field: number | null
  current: number
  previous: number
  name: number
}

export function measure(root: HTMLElement, stageWidth?: number): SceneSizes {
  const stages = [...root.querySelectorAll<HTMLElement>('[data-stage]')]
  if (stageWidth !== undefined) {
    for (const stage of stages) style(stage, 'width', `${stageWidth}px`)
  }
  const face = part(root, 'face')
  const bio = part(root, 'bio')
  const labels = Array.from(
    root.querySelectorAll<SVGTextElement>('[data-link] text'),
    (text) => {
      // A textPath can clip the measured name to the short pre-hydration arc.
      const probe = text.cloneNode(false) as SVGTextElement
      probe.textContent = text.textContent
      text.after(probe)
      try {
        return probe.getComputedTextLength?.() ?? 0
      } finally {
        probe.remove()
      }
    }
  )
  return {
    rest: face.offsetHeight - bio.offsetHeight,
    full: (bio.firstElementChild as HTMLElement).offsetHeight,
    faceW: face.offsetWidth,
    labels,
    below: stages.map(
      (stage) =>
        stage.getBoundingClientRect().height -
        part(stage, 'window').getBoundingClientRect().height
    ),
  }
}

const lastPoses = new WeakMap<Element, { def: IconDef; pose: number }>()

function paintIcon(parent: Element, def: IconDef, pose: number) {
  const group = parent.querySelector('[data-icon]')!
  const last = lastPoses.get(group)
  if (last?.def === def && last.pose === pose) return
  posed(def, pose).forEach((attrs, i) => {
    for (const [name, value] of Object.entries(attrs)) {
      if (name === 'f') attr(group.children[i], 'fill-opacity', value)
      else
        attr(
          group.children[i],
          name,
          typeof value === 'number' ? value.toFixed(2) : value
        )
    }
  })
  lastPoses.set(group, { def, pose })
}

function paintRim(
  nav: HTMLElement,
  l: Layout,
  f: ReturnType<typeof frame>,
  sizes: Sizes
) {
  const { r, moon } = l
  const svg = nav.querySelector('svg')!
  attr(svg, 'viewBox', `${-r} ${-r} ${2 * r} ${2 * r}`)
  const radius = f.rim.toFixed(2)
  // A complete circular guide fits even the outer labels during overlapping opens.
  attr(
    part(nav, 'arc'),
    'd',
    `M0,-${radius}A${radius},${radius} 0 0 0 0,${radius}A${radius},${radius} 0 0 0 0,-${radius}`
  )
  const moons = rimLayout(moon, sizes.labels, f.link)
  nav.querySelectorAll<SVGAElement>('[data-link]').forEach((link, i) => {
    const e = f.link[i]
    const { c0, c1, labelAt } = moons[i]
    const d = rimArc(f.rim, c0, c1)
    const hit = part(link, 'hit')
    const ring = part(link, 'moon')
    const core = part(link, 'core')
    for (const path of [hit, ring, core]) attr(path, 'd', d)
    attr(hit, 'stroke-width', moon + 8)
    attr(ring, 'stroke-width', moon)
    attr(core, 'stroke-width', moon - 3.5)
    attr(ring, 'stroke-opacity', 0.5 + 0.5 * clamp(2 * e))
    attr(core, 'stroke-opacity', 1 - clamp(2.2 * e))
    const glyph = part(link, 'glyph')
    const [x, y] = rimPoint(f.rim, c0)
    const turn = ((-c0 / f.rim) * clamp(e) * 180) / Math.PI
    attr(
      glyph,
      'transform',
      `translate(${x.toFixed(2)},${y.toFixed(2)}) rotate(${turn.toFixed(2)}) scale(${(moon / 48).toFixed(4)}) translate(-12,-12)`
    )
    paintIcon(glyph, GLYPHS[link.dataset.link as keyof typeof GLYPHS], clamp(e))
    attr(
      link.querySelector('textPath')!,
      'startOffset',
      (Math.PI * f.rim + labelAt).toFixed(2)
    )
    attr(link.querySelector('text')!, 'opacity', clamp((e - 0.5) / 0.45))
    link.toggleAttribute('data-on', e > 0.3)
  })
}

function paintOrbit(
  root: HTMLElement,
  view: Viewport,
  l: Layout,
  f: Frame,
  selected: PhaseDisplay
): Orbit | undefined {
  const nav = root.querySelector<HTMLElement>('[data-part="orbit"]')
  if (!nav) return
  const visible = f.top !== null && selected.field === f.top
  style(nav, 'opacity', visible ? f.orbitOpacity : 0)
  if (!visible || f.top === null) return

  const moons = nav.querySelectorAll<SVGAElement>('[data-moon]')
  const positions = orbit(
    l,
    l.slots[f.top],
    f.discX,
    f.discY,
    moons.length,
    f.open[f.top]
  )
  attr(nav.querySelector('svg')!, 'viewBox', `0 0 ${view.width} ${view.height}`)
  moons.forEach((moon, i) => {
    const { x, y } = positions.moons[i]
    const e = f.moon[i]
    const id = moon.dataset.moon as PhaseId
    attr(moon, 'transform', `translate(${x.toFixed(2)},${y.toFixed(2)})`)
    attr(part(moon, 'hit'), 'r', l.moon / 2 + 4)
    const fill = part(moon, 'fill')
    attr(fill, 'r', (l.moon / 2) * (0.55 + 0.45 * e))
    attr(fill, 'opacity', e)
    const ring = part(moon, 'ring')
    attr(ring, 'r', l.moon / 2 - 1)
    attr(ring, 'stroke-opacity', 0.55 + 0.45 * e)
    const glyph = part(moon, 'glyph')
    style(glyph, 'color', e > 0.5 ? 'var(--bg)' : '')
    attr(glyph, 'transform', `scale(${l.moon / 48}) translate(-12,-12)`)
    paintIcon(glyph, PHASE_GLYPHS[id], id === 'watch' ? f.play : e)
  })
  const label = part(nav, 'phase-name')
  const id = moons[selected.name]?.dataset.moon as PhaseId | undefined
  const text = id ? PHASE_NAME[id] : ''
  if (label.textContent !== text) label.textContent = text
  attr(label, 'x', positions.label.x)
  attr(label, 'y', positions.label.y)
  attr(label, 'text-anchor', positions.label.anchor)
  attr(label, 'opacity', f.label)
  return positions
}

interface Reveal {
  from: number
  to: number
  sizes: SceneSizes
  moon: { x: number; y: number }
  box: DOMRect
}
const reveals = new WeakMap<HTMLElement, Reveal>()

function paintWindow(
  stage: HTMLElement,
  i: number,
  l: Layout,
  view: Viewport,
  sizes: SceneSizes,
  f: Frame,
  selected: PhaseDisplay,
  positions?: Orbit
) {
  const win = part(stage, 'window')
  const layers = win.querySelectorAll<HTMLElement>('[data-layer]')
  const slot = l.slots[i]
  const current = i === selected.field ? selected.current : 0
  const layer = layers[current]
  const shot =
    i === selected.field && layer?.dataset.layer === 'look'
      ? layer.querySelector<HTMLElement>('figure[data-current="true"]')
      : null
  const aspect = Number((shot ?? layer)?.dataset.aspect)
  const below = sizes.below?.[i] ?? 0
  const controls = shot
    ? layer.clientHeight - (shot.querySelector('img')?.clientHeight ?? 0)
    : 0
  const playground = layer?.hasAttribute('data-playground')
  const theater =
    i === selected.field && (playground || aspect)
      ? theaterLayout(
          l,
          view,
          slot,
          below,
          playground ? null : aspect,
          controls
        )
      : null
  style(stage, 'left', `${theater?.x ?? slot.stageX}px`)
  style(stage, 'top', `${theater?.y ?? slot.stageY}px`)
  style(stage, 'width', `${theater?.width ?? l.stageW}px`)
  const height =
    theater?.height ??
    l.stageW * 0.625 + f.grow[i] * readRoom(l, view, slot, below)
  const tryOnly = layers.length === 1 && layers[0].dataset.layer === 'try'
  style(win, 'height', tryOnly ? '' : `${height}px`)
  const source = positions?.moons[current]
  let clip = ''
  if (
    source &&
    i === selected.field &&
    f.wipe[i] < 0.999 &&
    selected.previous !== current
  ) {
    let reveal = reveals.get(win)
    if (
      !reveal ||
      reveal.from !== selected.previous ||
      reveal.to !== current ||
      reveal.sizes !== sizes
    ) {
      reveal = {
        from: selected.previous,
        to: current,
        sizes,
        moon: source,
        box: win.getBoundingClientRect(),
      }
      reveals.set(win, reveal)
    }
    const { box } = reveal
    // The centred window moves up by half its growth while Read opens.
    const circle = wipeCircle(reveal.moon, {
      left: box.left,
      top: box.top - (height - box.height) / 2,
      width: box.width,
      height,
    })
    const radius = circle.r0 + (circle.r1 - circle.r0) * f.wipe[i]
    clip = `circle(${radius.toFixed(2)}px at ${circle.ox.toFixed(2)}px ${circle.oy.toFixed(2)}px)`
  } else {
    reveals.delete(win)
  }
  layers.forEach((layer, index) => {
    style(
      layer,
      'visibility',
      index === current || (clip && index === selected.previous)
        ? 'visible'
        : 'hidden'
    )
    style(layer, 'z-index', index === current ? 1 : 0)
    style(layer, 'clip-path', index === current ? clip : '')
  })
}

export function paint(
  root: HTMLElement,
  view: Viewport,
  l: Layout,
  fieldIds: string[],
  m: Motion,
  sizes: SceneSizes,
  selected: PhaseDisplay = { field: null, current: 0, previous: 0, name: 0 }
): void {
  const room = bioRoom(l, view, sizes)
  const f = frame(l, m, room)
  style(root, '--r', `${l.r}px`)
  const fields = part(root, 'fields')
  attr(fields, 'viewBox', `0 0 ${view.width} ${view.height}`)
  const sectors = part(fields, 'sectors')
  const links = new Map(
    Array.from(
      sectors.querySelectorAll<SVGAElement>('[data-field]'),
      (anchor) => [anchor.dataset.field, anchor]
    )
  )
  const seams = part<SVGPathElement>(fields, 'seams')
  attr(
    seams,
    'd',
    seamPath(view, l, fieldIds.length, m.fan, f.peek, {
      open: f.open,
      discX: f.discX,
      discY: f.discY,
      radius: l.r * f.plateScale,
    })
  )
  attr(seams, 'opacity', f.seamOpacity)
  const marks = fields.querySelectorAll<SVGGElement>('[data-mark]')
  const stages = root.querySelectorAll<HTMLElement>('[data-stage]')
  const positions = paintOrbit(root, view, l, f, selected)
  fieldIds.forEach((id, i) => {
    const slot = l.slots[i]
    const link = links.get(id)!
    attr(
      link.querySelector('path')!,
      'd',
      sectorPath(view, l, i, fieldIds.length, m.fan, f.open[i], f.peek)
    )
    const mark = marks[i]
    const box = markBox(l, slot, f.peek[i])
    attr(
      mark,
      'transform',
      `translate(${box.x.toFixed(2)},${box.y.toFixed(2)}) scale(${box.scale.toFixed(4)})`
    )
    attr(mark, 'opacity', f.markOpacity)
    paintIcon(mark, MARKS[mark.dataset.iconId as keyof typeof MARKS], f.pose[i])
    const stage = stages[i]
    style(stage, '--o', f.open[i])
    style(stage, 'visibility', f.open[i] > 0.02 ? 'visible' : 'hidden')
    paintWindow(stage, i, l, view, sizes, f, selected, positions)
  })
  const order = fieldIds.map((id) => links.get(id)!)
  if (f.top !== null) order.push(...order.splice(f.top, 1))
  const focused = order.findIndex(
    (link) => link === root.ownerDocument.activeElement
  )
  // Move siblings on either side of focus. Moving the focused SVG link blurs it.
  for (let i = 0; i < focused; i++) {
    if (order[i] !== sectors.children[i])
      sectors.insertBefore(order[i], sectors.children[i])
  }
  for (let i = order.length - 1; i > focused; i--) {
    const next = order[i + 1] ?? null
    if (order[i].nextElementSibling !== next)
      sectors.insertBefore(order[i], next)
  }

  style(
    part(root, 'disc'),
    'transform',
    `translate(${f.discX - l.r}px, ${f.discY - l.r}px) rotate(${f.discTurn}rad)`
  )
  style(part(root, 'plate'), 'transform', `scale(${f.plateScale})`)
  style(part(root, 'face'), 'opacity', f.faceOpacity)
  const rim = part(root, 'rim')
  style(rim, 'opacity', f.faceOpacity)
  paintRim(rim, l, f, sizes)
  const bio = part(root, 'bio')
  style(bio, 'height', `${f.bioHeight}px`)
  style(bio, 'opacity', f.bioOpacity)
  bio.toggleAttribute('data-long', room.scrolls)
  attr(bio, 'tabindex', room.scrolls ? 0 : -1)
  const back = part(root, 'back')
  style(
    back,
    'transform',
    `translate(${f.backX}px, ${f.backY}px) rotate(${f.backTurn}rad)`
  )
  style(back, 'opacity', f.backOpacity)
  style(back, 'pointer-events', f.backOpacity > 0.5 ? 'auto' : 'none')
}
