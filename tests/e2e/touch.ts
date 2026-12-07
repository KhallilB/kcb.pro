import type { Page } from '@playwright/test'

type Point = { x: number; y: number }

export async function swipe(page: Page, from: Point, to: Point, ms = 250) {
  const cdp = await page.context().newCDPSession(page)
  const steps = 12
  const start = Date.now() / 1000
  // Event times follow the planned schedule, not CDP's per-step latency.
  const send = (type: string, step: number, p?: Point) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: p ? [{ x: p.x, y: p.y }] : [],
      timestamp: start + (ms / 1000) * (step / steps),
    })
  await send('touchStart', 0, from)
  for (let i = 1; i <= steps; i++) {
    await page.waitForTimeout(ms / steps)
    const t = i / steps
    await send('touchMove', i, {
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
    })
  }
  await send('touchEnd', steps)
  await cdp.detach()
}
