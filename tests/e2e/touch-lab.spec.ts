import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import {
  checkFollowsThroughRest,
  finger,
  native,
  skipIfSlow,
  swipe,
  trace,
  type Point,
} from './touch'

async function openLab(page: Page, mode = 'engine') {
  test.skip(
    process.env.VITE_TOUCH_LAB !== '1',
    'the lab prerenders only when VITE_TOUCH_LAB=1'
  )
  await page.goto(`/__touch-lab?mode=${mode}`)
  await expect(page.getByRole('radio', { name: 'Engine' })).toBeVisible()
  if (mode !== 'engine') {
    await expect(page.locator(`input[value='${mode}']`)).toBeChecked()
  }
}

const centre = async (page: Page, selector: string): Promise<Point> => {
  const box = (await page.locator(selector).first().boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test('lab renders five benches and the mode toggle rewrites copy and URL', async ({
  page,
}) => {
  await openLab(page)
  await expect(page.locator('[data-bench]')).toHaveCount(5)
  await page.getByRole('radio', { name: 'Best CSS' }).check()
  await expect(page).toHaveURL(/mode=platform/)
  await expect(
    page.locator("[data-bench='press'] [data-lab='feel']")
  ).toContainText('CSS fixes the flash')
  await page.getByRole('button', { name: 'Press me' }).press('Enter')
  await expect(page.locator("[data-lab='press-status']")).toHaveText(
    'Activated 1 · last: activated'
  )
})

test('touch ownership is declared up front per surface @touch', async ({
  page,
}) => {
  await openLab(page)
  const css = await page.evaluate(() => {
    const of = (s: string) => getComputedStyle(document.querySelector(s)!)
    return {
      root: getComputedStyle(document.documentElement).touchAction,
      tile: of("[data-lab='throw-tile']").touchAction,
      swipe: of("[data-lab='swipe-list']").touchAction,
      press: of("[data-lab='press-engine']").touchAction,
    }
  })
  expect(css.root).toBe('manipulation')
  expect(css.tile).toBe('none')
  expect(css.swipe).toContain('pan-y')
  expect(css.swipe).toContain('pinch-zoom')
  expect(css.press).toBe('pan-y pinch-zoom')
})

test('press: a still tap activates once; a long slide never does @touch', async ({
  page,
}) => {
  await openLab(page)
  const button = page.getByRole('button', { name: 'Press me' })
  await button.scrollIntoViewIfNeeded()
  const at = await centre(page, "[data-lab='press-engine']")
  await swipe(page, at, { x: at.x + 3, y: at.y + 2 }, 80, { click: true })
  const status = page.locator("[data-lab='press-status']")
  await expect(status).toHaveText('Activated 1 · last: activated')

  // On a scrolling page the browser usually cancels first; either way, no activation.
  await swipe(page, at, { x: at.x + 160, y: at.y + 140 }, 300, { click: true })
  await expect(status).toContainText('Activated 1')
  await expect(status).not.toHaveText('Activated 1 · last: activated')
})

for (const mode of ['platform', 'engine']) {
  test(`press (${mode}): a sideways slide is never taken as a pan @touch`, async ({
    page,
  }) => {
    await openLab(page, mode)
    const button = page.getByRole('button', { name: 'Press me' })
    await button.scrollIntoViewIfNeeded()
    await page.evaluate(() => {
      const w = window as unknown as { cancels: number }
      w.cancels = 0
      window.addEventListener('pointercancel', () => w.cancels++)
    })
    const at = await centre(page, `[data-lab='press-${mode}']`)
    const f = await finger(page, at)
    for (const [dx, t] of [
      [10, 260],
      [40, 300],
      [80, 340],
      [40, 420],
      [0, 460],
    ] as const) {
      await f.move({ x: at.x + dx, y: at.y }, t)
    }
    await f.up({ click: true, atMs: 520 })
    const status = page.locator("[data-lab='press-status']")
    await expect(status).not.toContainText('scroll took the touch')
    expect(
      await page.evaluate(
        () => (window as unknown as { cancels: number }).cancels
      )
    ).toBe(0)
    // Only the engine re-presses on the way back; a moved touch is no tap to the browser.
    if (mode === 'engine') {
      await expect(status).toHaveText('Activated 1 · last: activated')
    }
  })
}

async function openSheet(page: Page) {
  await page.locator("[data-lab='sheet-open']").click()
  const sheet = page.locator("[data-lab='sheet']")
  await expect(sheet).toHaveAttribute('data-detent', 'Peek')
  // Arrival spring settles before any gesture.
  await page.waitForTimeout(900)
  return sheet
}

test('sheet: a slow pull tracks the finger 1:1, a quick flick projects to Half @touch', async ({
  page,
}) => {
  await openLab(page)
  const sheet = await openSheet(page)
  const v = page.viewportSize()!
  const grab = { x: v.width / 2, y: v.height * 0.85 }

  // 10 px steps: the sheet waits out its 10 px slop, then catches up within one step.
  const samples = await trace(
    page,
    () => swipe(page, grab, { x: grab.x, y: grab.y - 120 }, 900),
    { selector: "[data-lab='sheet']" }
  )
  skipIfSlow(samples)
  checkFollowsThroughRest(samples, 'y')

  await page.getByRole('button', { name: 'Peek' }).click()
  await page.waitForTimeout(900)
  await swipe(page, grab, { x: grab.x, y: grab.y - 90 }, 70)
  await expect(sheet).toHaveAttribute('data-detent', 'Half')
})

test('sheet: at Full the list scrolls, and a new pull at its top drags the sheet @touch', async ({
  page,
}) => {
  await openLab(page)
  const sheet = await openSheet(page)
  await page.getByRole('button', { name: 'Full' }).click()
  await expect(sheet).toHaveAttribute('data-detent', 'Full')
  const list = page.locator("[data-lab='sheet-list']")
  // Unlocks only once the sheet rests: a touch while it flies catches the sheet.
  await expect(list).toHaveAttribute('data-scroll', 'on')

  const v = page.viewportSize()!
  const mid = { x: v.width / 2, y: v.height * 0.6 }
  // Synthetic WebKit and Gecko touches never scroll natively.
  if (native(page)) {
    await swipe(page, mid, { x: mid.x, y: mid.y - 220 }, 300)
    await expect
      .poll(() => list.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(40)
    await expect(sheet).toHaveAttribute('data-detent', 'Full')
  }

  // Let the list's own fling finish, or it scrolls on past the reset.
  await page.waitForTimeout(1200)
  await list.evaluate((el) => (el.scrollTop = 0))
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBe(0)
  await swipe(page, mid, { x: mid.x, y: mid.y + 260 }, 180)
  await expect(sheet).not.toHaveAttribute('data-detent', 'Full')
})

test('throw: the tile tracks the finger in 2D and lands in the corner the flick aims at @touch', async ({
  page,
}) => {
  await openLab(page)
  const tile = page.locator("[data-lab='throw-tile']")
  await tile.scrollIntoViewIfNeeded()
  await expect(tile).toHaveAttribute('data-corner', 'bottom right')
  const start = await centre(page, "[data-lab='throw-tile']")

  const samples = await trace(
    page,
    () => swipe(page, start, { x: start.x - 90, y: start.y - 80 }, 120),
    { selector: "[data-lab='throw-tile']" },
    { finger: 'pointer' }
  )
  skipIfSlow(samples)
  checkFollowsThroughRest(samples, 'x')
  checkFollowsThroughRest(samples, 'y')
  await expect(tile).toHaveAttribute('data-corner', 'top left')
})

test('recorder: a recorded throw yields frames, the finger and the tile path, and skips its own taps @touch', async ({
  page,
}) => {
  await openLab(page)
  const tile = page.locator("[data-lab='throw-tile']")
  await tile.scrollIntoViewIfNeeded()
  const record = page
    .locator("[data-bench='throw']")
    .getByRole('button', { name: /Record|Stop/ })
  await record.click()
  await expect(record).toHaveAttribute('aria-pressed', 'true')

  const start = await centre(page, "[data-lab='throw-tile']")
  await swipe(page, start, { x: start.x - 90, y: start.y - 80 }, 120)
  await expect(tile).toHaveAttribute('data-corner', 'top left')
  await page.waitForTimeout(600)
  await record.click()
  await expect(
    page.locator("[data-bench='throw']").getByRole('status')
  ).toContainText('frames')

  const trace = await page.evaluate(() => {
    const traces = (window as { __labTraces?: unknown[] }).__labTraces ?? []
    return traces[traces.length - 1] as {
      meta: { bench: string; mode: string }
      frames: {
        finger: Point | null
        rects: { tile: { x: number; y: number }[] }
      }[]
      events: { type: string; pointerType: string }[]
    }
  })
  expect(trace.meta).toMatchObject({ bench: 'throw', mode: 'engine' })
  expect(trace.frames.length).toBeGreaterThan(10)
  expect(trace.frames.some((f) => f.finger)).toBe(true)
  const [first, last] = [trace.frames[0], trace.frames.at(-1)!]
  expect(last.rects.tile[0].x).toBeLessThan(first.rects.tile[0].x - 40)
  expect(last.rects.tile[0].y).toBeLessThan(first.rects.tile[0].y - 40)
  const touches = trace.events.filter((e) => e.pointerType === 'touch')
  expect(touches.filter((e) => e.type === 'pointerdown')).toHaveLength(1)
  expect(touches.filter((e) => e.type === 'pointerup')).toHaveLength(1)
})

for (const mode of ['stock', 'platform', 'engine']) {
  test(`throw (${mode}): the tile stays in its corner when the stage resizes`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 844, height: 390 })
    await openLab(page, mode)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.locator("[data-lab='throw-stage']").scrollIntoViewIfNeeded()
    // Gap from the tile to the stage's bottom-right padding edge; 12 px is the corner inset.
    const gap = () =>
      page.evaluate(() => {
        const s = document.querySelector<HTMLElement>(
          "[data-lab='throw-stage']"
        )!
        const t = document.querySelector<HTMLElement>(
          "[data-lab='throw-tile']"
        )!
        const sr = s.getBoundingClientRect()
        const tr = t.getBoundingClientRect()
        return {
          right: Math.round(sr.left + s.clientLeft + s.clientWidth - tr.right),
          bottom: Math.round(sr.top + s.clientTop + s.clientHeight - tr.bottom),
        }
      })
    await expect(page.locator("[data-lab='throw-tile']")).toHaveAttribute(
      'data-corner',
      'bottom right'
    )
    await expect.poll(gap).toEqual({ right: 12, bottom: 12 })
  })
}

test('throw: stock lands on the nearest corner whatever the flick @touch', async ({
  page,
}) => {
  await openLab(page, 'stock')
  const tile = page.locator("[data-lab='throw-tile']")
  await tile.scrollIntoViewIfNeeded()
  const start = await centre(page, "[data-lab='throw-tile']")
  await swipe(page, start, { x: start.x - 90, y: start.y - 80 }, 120)
  await expect(tile).toHaveAttribute('data-corner', 'bottom right')
})

test('swipe: a full pull archives; a vertical drag scrolls and leaves rows shut @touch', async ({
  page,
}) => {
  await openLab(page)
  const list = page.locator("[data-lab='swipe-list']")
  await list.scrollIntoViewIfNeeded()
  const row = await centre(page, "[data-face='0']")
  const scrollBefore = await page.evaluate(() => window.scrollY)
  await swipe(page, row, { x: row.x + 6, y: row.y - 160 }, 300)
  if (native(page)) {
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .not.toBe(scrollBefore)
  }
  expect(
    await page.locator("[data-face='0']").evaluate((el) => el.style.transform)
  ).toMatch(/translate3d\((-?0)px/)

  await list.scrollIntoViewIfNeeded()
  const target = await centre(page, "[data-face='1']")
  const v = page.viewportSize()!
  // Arming needs 55% of the row: start near its right edge.
  await swipe(
    page,
    { x: v.width * 0.9, y: target.y },
    { x: v.width * 0.15, y: target.y },
    260
  )
  await expect(page.locator("[data-lab='swipe-status']")).toHaveText(
    'Archived “Lunch on Thursday?”'
  )
})

test('morph: a downward flick on the open card flies it back into its slot @touch', async ({
  page,
}) => {
  await openLab(page)
  const card = page.locator("[data-lab='morph-card-0']")
  await card.scrollIntoViewIfNeeded()
  await card.click()
  const panel = page.locator("[data-lab='morph-panel']")
  await expect(panel).toHaveAttribute('data-progress', '1.000')
  const v = page.viewportSize()!
  const f = await finger(page, { x: v.width / 2, y: v.height * 0.6 })
  for (let i = 1; i <= 6; i++) {
    await f.move({ x: v.width / 2 + i * 4, y: v.height * 0.6 + i * 25 }, i * 12)
  }
  await f.up({ atMs: 80 })
  await expect(panel).toHaveCount(0)
  await expect(card).toBeVisible()
})
