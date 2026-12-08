import type { Locator } from '@playwright/test'

/** True when any part of the element's box is on screen; toBeInViewport misreads SVG in WebKit. */
export function onScreen(el: Locator): Promise<boolean> {
  return el.first().evaluate((node) => {
    const r = node.getBoundingClientRect()
    return (
      r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight
    )
  })
}
