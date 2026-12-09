import {
  bioRoom,
  clamp,
  markBox,
  phaseWindow,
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
import {
  frame as calculateFrame,
  type Frame,
  type Motion,
} from '@app/eclipse/frame'
import { PHASE_NAME } from '@app/eclipse/phases'
import type { PhaseId } from '@app/portfolio/domain/types'
import {
  GLYPHS,
  MARKS,
  PHASE_GLYPHS,
  posed,
  type IconDef,
} from '@app/eclipse/marks'
import type { SceneSizes } from './measureScene'
import { part, style } from './sceneDom'

function attr(node: Element, key: string, value: string | number) {
  const text = String(value)
  if (node.getAttribute(key) !== text) node.setAttribute(key, text)
}

export interface ViewDisplay {
  fieldIndex: number | null
  currentViewIndex: number
  previousViewIndex: number
  labelViewIndex: number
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

function paintContactLinks(
  nav: HTMLElement,
  layout: Layout,
  frame: Frame,
  sizes: Sizes
) {
  const { r, moon } = layout
  const svg = nav.querySelector('svg')!
  attr(svg, 'viewBox', `${-r} ${-r} ${2 * r} ${2 * r}`)
  const radius = frame.rim.toFixed(2)
  // A complete circular guide fits even the outer labels during overlapping opens.
  attr(
    part(nav, 'arc'),
    'd',
    `M0,-${radius}A${radius},${radius} 0 0 0 0,${radius}A${radius},${radius} 0 0 0 0,-${radius}`
  )
  const moons = rimLayout(moon, sizes.labels, frame.link)
  nav.querySelectorAll<SVGAElement>('[data-link]').forEach((link, i) => {
    const e = frame.link[i]
    const { c0, c1, labelAt } = moons[i]
    const d = rimArc(frame.rim, c0, c1)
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
    const [x, y] = rimPoint(frame.rim, c0)
    const turn = ((-c0 / frame.rim) * clamp(e) * 180) / Math.PI
    attr(
      glyph,
      'transform',
      `translate(${x.toFixed(2)},${y.toFixed(2)}) rotate(${turn.toFixed(2)}) scale(${(moon / 48).toFixed(4)}) translate(-12,-12)`
    )
    paintIcon(glyph, GLYPHS[link.dataset.link as keyof typeof GLYPHS], clamp(e))
    attr(
      link.querySelector('textPath')!,
      'startOffset',
      (Math.PI * frame.rim + labelAt).toFixed(2)
    )
    attr(link.querySelector('text')!, 'opacity', clamp((e - 0.5) / 0.45))
    link.toggleAttribute('data-on', e > 0.3)
  })
}

function paintProjectViewNav(
  root: HTMLElement,
  viewport: Viewport,
  layout: Layout,
  frame: Frame,
  selected: ViewDisplay
): Orbit | undefined {
  const nav = root.querySelector<HTMLElement>('[data-part="orbit"]')
  if (!nav) return
  const visible = frame.top !== null && selected.fieldIndex === frame.top
  style(nav, 'opacity', visible ? frame.orbitOpacity : 0)
  if (!visible || frame.top === null) return

  const moons = nav.querySelectorAll<SVGAElement>('[data-moon]')
  const positions = orbit(
    layout,
    layout.slots[frame.top],
    frame.discX,
    frame.discY,
    moons.length,
    frame.open[frame.top]
  )
  attr(
    nav.querySelector('svg')!,
    'viewBox',
    `0 0 ${viewport.width} ${viewport.height}`
  )
  moons.forEach((moon, i) => {
    const { x, y } = positions.moons[i]
    const e = frame.moon[i]
    const id = moon.dataset.moon as PhaseId
    attr(moon, 'transform', `translate(${x.toFixed(2)},${y.toFixed(2)})`)
    attr(part(moon, 'hit'), 'r', layout.moon / 2 + 4)
    const fill = part(moon, 'fill')
    attr(fill, 'r', (layout.moon / 2) * (0.55 + 0.45 * e))
    attr(fill, 'opacity', e)
    const ring = part(moon, 'ring')
    attr(ring, 'r', layout.moon / 2 - 1)
    attr(ring, 'stroke-opacity', 0.55 + 0.45 * e)
    moon.toggleAttribute('data-on', e > 0.5)
    const glyph = part(moon, 'glyph')
    style(glyph, 'color', e > 0.5 ? 'var(--bg)' : '')
    attr(glyph, 'transform', `scale(${layout.moon / 48}) translate(-12,-12)`)
    paintIcon(glyph, PHASE_GLYPHS[id], id === 'watch' ? frame.play : e)
  })
  const label = part(nav, 'phase-name')
  const id = moons[selected.labelViewIndex]?.dataset.moon as PhaseId | undefined
  const text = id ? PHASE_NAME[id] : ''
  if (label.textContent !== text) label.textContent = text
  attr(label, 'x', positions.label.x)
  attr(label, 'y', positions.label.y)
  attr(label, 'text-anchor', positions.label.anchor)
  attr(label, 'opacity', frame.label)
  return positions
}

type VisibleLayers = { index: number; coverage: number }[]
const windows = new WeakMap<
  HTMLElement,
  { currentViewIndex: number; start: VisibleLayers; visible: VisibleLayers }
>()

function visibleLayers(
  win: HTMLElement,
  currentViewIndex: number,
  previousViewIndex: number,
  progress: number
): VisibleLayers {
  const settled = (index: number) => [{ index, coverage: 1 }]
  const last = windows.get(win)
  if (progress >= 0.999 || currentViewIndex === previousViewIndex) {
    const visible = settled(currentViewIndex)
    windows.set(win, { currentViewIndex, start: visible, visible })
    return visible
  }

  // A second press starts from the pixels already on screen.
  const start =
    last?.currentViewIndex === currentViewIndex
      ? last.start
      : (last?.visible ?? settled(previousViewIndex))
  // A wipe at 0 is settled where it began: previous, or the pixels an interrupted wipe left.
  if (progress <= 0.001) {
    windows.set(win, { currentViewIndex, start, visible: start })
    return start
  }
  const order = start.findIndex((layer) => layer.index === currentViewIndex)
  const visible = start.map((layer, i) => {
    if (layer.index === currentViewIndex)
      return {
        index: currentViewIndex,
        coverage: layer.coverage + (1 - layer.coverage) * progress,
      }
    if (order >= 0 && i > order)
      return { index: layer.index, coverage: layer.coverage * (1 - progress) }
    return layer
  })
  if (order < 0) visible.push({ index: currentViewIndex, coverage: progress })
  windows.set(win, { currentViewIndex, start, visible })
  return visible
}

function paintFieldWindow(
  stage: HTMLElement,
  fieldIndex: number,
  layout: Layout,
  viewport: Viewport,
  sizes: SceneSizes,
  frame: Frame,
  selected: ViewDisplay,
  galleryControlsHeight: number,
  positions?: Orbit
) {
  const win = part(stage, 'window')
  const layers = win.querySelectorAll<HTMLElement>('[data-layer]')
  const slot = layout.slots[fieldIndex]
  const currentViewIndex =
    fieldIndex === selected.fieldIndex ? selected.currentViewIndex : 0
  const below = sizes.below[fieldIndex]
  const single = layers.length === 1 ? layers[0] : undefined
  const shot = single?.querySelector<HTMLElement>('figure[data-current="true"]')
  const aspect = Number((shot ?? single)?.dataset.aspect)
  const playground = single?.hasAttribute('data-playground')
  const bounds = !single
    ? phaseWindow(layout, viewport, slot, Math.max(0, ...sizes.below))
    : fieldIndex === selected.fieldIndex && (playground || aspect)
      ? theaterLayout(
          layout,
          viewport,
          slot,
          below,
          playground ? null : aspect,
          galleryControlsHeight
        )
      : {
          x: slot.stageX,
          y: slot.stageY,
          width: layout.stageW,
          height:
            layout.stageW * 0.625 +
            frame.grow[fieldIndex] * readRoom(layout, viewport, slot, below),
        }
  const visible = visibleLayers(
    win,
    currentViewIndex,
    selected.previousViewIndex,
    fieldIndex === selected.fieldIndex && positions ? frame.wipe[fieldIndex] : 1
  )
  const { x, y, width, height } = bounds
  style(stage, 'left', `${x}px`)
  style(stage, 'top', `${y}px`)
  style(stage, 'width', `${width}px`)
  const tryOnly = single?.dataset.layer === 'try'
  style(win, 'height', tryOnly ? '' : `${height}px`)
  layers.forEach((layer, index) => {
    const order = visible.findIndex((entry) => entry.index === index)
    const entry = visible[order]
    const moon = positions?.moons[index]
    let clip = ''
    if (entry && entry.coverage < 1 && moon) {
      const circle = wipeCircle(moon, {
        left: x - width / 2,
        top: y - (height + below) / 2,
        width,
        height,
      })
      const radius = circle.r0 + (circle.r1 - circle.r0) * entry.coverage
      clip = `circle(${radius.toFixed(2)}px at ${circle.ox.toFixed(2)}px ${circle.oy.toFixed(2)}px)`
    }
    style(layer, 'visibility', entry ? 'visible' : 'hidden')
    style(layer, 'z-index', Math.max(0, order))
    style(layer, 'clip-path', clip)
  })
}

export function paintScene(
  root: HTMLElement,
  viewport: Viewport,
  layout: Layout,
  fieldIds: string[],
  motion: Motion,
  sizes: SceneSizes,
  selected: ViewDisplay = {
    fieldIndex: null,
    currentViewIndex: 0,
    previousViewIndex: 0,
    labelViewIndex: 0,
  },
  galleryControlsHeight = 0
): void {
  const room = bioRoom(layout, viewport, sizes)
  const frame = calculateFrame(layout, motion, room)
  style(root, '--r', `${layout.r}px`)
  const fields = part(root, 'fields')
  attr(fields, 'viewBox', `0 0 ${viewport.width} ${viewport.height}`)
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
    seamPath(viewport, layout, fieldIds.length, motion.fan, frame.peek, {
      open: frame.open,
      discX: frame.discX,
      discY: frame.discY,
      radius: layout.r * frame.plateScale,
    })
  )
  attr(seams, 'opacity', frame.seamOpacity)
  const marks = fields.querySelectorAll<SVGGElement>('[data-mark]')
  const stages = root.querySelectorAll<HTMLElement>('[data-stage]')
  const positions = paintProjectViewNav(root, viewport, layout, frame, selected)
  fieldIds.forEach((id, i) => {
    const slot = layout.slots[i]
    const link = links.get(id)!
    attr(
      link.querySelector('path')!,
      'd',
      sectorPath(
        viewport,
        layout,
        i,
        fieldIds.length,
        motion.fan,
        frame.open[i],
        frame.peek
      )
    )
    const mark = marks[i]
    const box = markBox(layout, slot, frame.peek[i], motion.fan)
    attr(
      mark,
      'transform',
      `translate(${box.x.toFixed(2)},${box.y.toFixed(2)}) scale(${box.scale.toFixed(4)})`
    )
    attr(mark, 'opacity', frame.markOpacity)
    paintIcon(
      mark,
      MARKS[mark.dataset.iconId as keyof typeof MARKS],
      frame.pose[i]
    )
    const stage = stages[i]
    style(stage, '--o', frame.open[i])
    style(stage, 'visibility', frame.open[i] > 0.02 ? 'visible' : 'hidden')
    paintFieldWindow(
      stage,
      i,
      layout,
      viewport,
      sizes,
      frame,
      selected,
      galleryControlsHeight,
      positions
    )
  })
  const order = fieldIds.map((id) => links.get(id)!)
  if (frame.top !== null) order.push(...order.splice(frame.top, 1))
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
    `translate(${frame.discX - layout.r}px, ${frame.discY - layout.r}px) rotate(${frame.discTurn}rad)`
  )
  style(part(root, 'plate'), 'transform', `scale(${frame.plateScale})`)
  style(part(root, 'face'), 'opacity', frame.faceOpacity)
  const rim = part(root, 'rim')
  style(rim, 'opacity', frame.faceOpacity)
  paintContactLinks(rim, layout, frame, sizes)
  const bio = part(root, 'bio')
  style(bio, 'height', `${frame.bioHeight}px`)
  style(bio, 'opacity', frame.bioOpacity)
  bio.toggleAttribute('data-long', room.scrolls)
  attr(bio, 'tabindex', room.scrolls ? 0 : -1)
  const back = part(root, 'back')
  style(
    back,
    'transform',
    `translate(${frame.backX}px, ${frame.backY}px) rotate(${frame.backTurn}rad)`
  )
  style(back, 'opacity', frame.backOpacity)
  style(back, 'pointer-events', frame.backOpacity > 0.5 ? 'auto' : 'none')
}
