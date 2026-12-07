import {
  bioRoom,
  clamp,
  markBox,
  rimArc,
  rimLayout,
  rimPoint,
  seamPath,
  sectorPath,
  type Layout,
  type Sizes,
  type Viewport,
} from '@app/eclipse/geometry'
import { frame, type Motion } from '@app/eclipse/frame'
import { GLYPHS, MARKS, posed, type IconDef } from '@app/eclipse/marks'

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

export function measure(root: HTMLElement): Sizes {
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

export function paint(
  root: HTMLElement,
  view: Viewport,
  l: Layout,
  fieldIds: string[],
  m: Motion,
  sizes: Sizes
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
    style(stage, 'left', `${slot.stageX}px`)
    style(stage, 'top', `${slot.stageY}px`)
    style(stage, 'width', `${l.stageW}px`)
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
