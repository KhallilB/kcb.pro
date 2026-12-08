import {
  phaseWindow,
  type Layout,
  type Sizes,
  type Viewport,
} from '@app/eclipse/geometry'
import { part, style } from './sceneDom'

export interface SceneSizes extends Sizes {
  below: number[]
}

export function measureScene(
  root: HTMLElement,
  layout: Layout,
  viewport: Viewport
): SceneSizes {
  style(root, '--r', `${layout.r}px`)
  const stages = [...root.querySelectorAll<HTMLElement>('[data-stage]')]
  stages.forEach((stage, i) => {
    const width = stage.querySelector('[data-layer]:nth-child(2)')
      ? phaseWindow(layout, viewport, layout.slots[i], 0).width
      : layout.stageW
    style(stage, 'width', `${width}px`)
  })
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

export function measureGalleryControls(layer: HTMLElement): number {
  const shot = layer.querySelector<HTMLElement>('figure[data-current="true"]')
  return shot
    ? layer.clientHeight - (shot.querySelector('img')?.clientHeight ?? 0)
    : 0
}
