import { expect, test, type Page } from '@playwright/test'
import {
  checkFollowsThroughRest,
  checkTrace,
  finger,
  native,
  skipIfSlow,
  swipe,
  trace,
} from './touch'

async function openLab(page: Page) {
  test.skip(
    process.env.VITE_TOUCH_LAB !== '1',
    'touch scroll lab prerenders only when VITE_TOUCH_LAB=1'
  )
  await page.goto('/__touch-lab')
  await expect(page.locator('[data-lab="pager"]')).toBeVisible()
}

test('lab CSS keeps root manipulation, pan-y pinch-zoom on pager, and contain on sheet scroller @touch', async ({
  page,
}) => {
  await openLab(page)
  const css = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement)
    const pager = getComputedStyle(
      document.querySelector('[data-lab="pager"]')!
    )
    const sheet = getComputedStyle(
      document.querySelector('[data-lab="sheet"]')!
    )
    const scroller = getComputedStyle(
      document.querySelector('[data-lab="sheet-scroller"]')!
    )
    return {
      rootTouch: root.touchAction,
      pagerTouch: pager.touchAction,
      sheetTouch: sheet.touchAction,
      scrollerOverscroll: scroller.overscrollBehaviorY,
    }
  })
  expect(css.rootTouch).toBe('manipulation')
  expect(css.pagerTouch).toContain('pan-y')
  expect(css.pagerTouch).toContain('pinch-zoom')
  expect(css.sheetTouch).toBe('manipulation')
  expect(css.scrollerOverscroll).toBe('contain')
})

test('vertical drag over the pager scrolls the page without changing cards @touch', async ({
  page,
}) => {
  await openLab(page)
  await page.evaluate(() => window.scrollTo(0, 180))
  const startScroll = await page.evaluate(() => window.scrollY)
  expect(startScroll).toBeGreaterThan(100)

  const box = (await page.locator('[data-lab="pager"]').boundingBox())!
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2

  await page.evaluate(() => {
    ;(window as unknown as { prevented: boolean }).prevented = false
    document.addEventListener(
      'touchmove',
      (e) => {
        if (e.defaultPrevented) {
          ;(window as unknown as { prevented: boolean }).prevented = true
        }
      },
      { passive: true }
    )
  })

  await swipe(page, { x: cx, y: cy + 60 }, { x: cx + 14, y: cy - 150 }, 320)
  await expect(page.getByRole('status')).toHaveText('Card 1 of 3')
  expect(
    await page.evaluate(
      () => (window as unknown as { prevented: boolean }).prevented
    )
  ).toBe(false)

  if (native(page)) {
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(startScroll + 40)
  }
})

test.describe('lab smooth traces', () => {
  test.describe.configure({ retries: process.platform === 'darwin' ? 2 : 0 })

  test('shallow diagonal pager swipe tracks 1:1 and keeps scrollY steady @touch', async ({
    page,
  }) => {
    await openLab(page)
    await page.evaluate(() => window.scrollTo(0, 200))
    const scrollBefore = await page.evaluate(() => window.scrollY)
    const box = (await page.locator('[data-lab="pager"]').boundingBox())!
    const from = { x: box.x + box.width * 0.82, y: box.y + box.height * 0.5 }
    const to = {
      x: box.x + box.width * 0.18,
      y: box.y + box.height * 0.5 + 38,
    }

    const samples = await trace(page, () => swipe(page, from, to, 400), {
      selector: '[data-lab="card-0"]',
    })
    skipIfSlow(samples)
    checkTrace(samples, {
      axis: 'x',
      direction: -1,
      travel: box.width,
      follow: 'disc',
    })
    await expect(page.getByRole('status')).toHaveText('Card 2 of 3')
    const scrollAfter = await page.evaluate(() => window.scrollY)
    expect(Math.abs(scrollAfter - scrollBefore)).toBeLessThanOrEqual(2)
  })

  test('pager reversal across Card 2 tracks continuously through rest @touch', async ({
    page,
  }) => {
    await openLab(page)
    await page.getByRole('button', { name: 'Next card' }).tap()
    await page.waitForTimeout(550)
    await expect(page.getByRole('status')).toHaveText('Card 2 of 3')

    const box = (await page.locator('[data-lab="pager"]').boundingBox())!
    const from = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 }
    const w = box.width
    const path = [
      ...Array.from({ length: 8 }, (_, i) => -0.03 * (i + 1)),
      ...Array.from({ length: 20 }, (_, i) => -0.24 + 0.035 * (i + 1)),
    ]

    const samples = await trace(
      page,
      async () => {
        const f = await finger(page, from)
        for (const [i, share] of path.entries()) {
          await page.waitForTimeout(20)
          await f.move({ x: from.x + share * w, y: from.y }, 20 * (i + 1))
        }
        await f.up({ atMs: 20 * (path.length + 1) })
      },
      { selector: '[data-lab="card-1"]' }
    )
    skipIfSlow(samples)
    checkFollowsThroughRest(samples, 'x')
    await expect(page.getByRole('status')).toHaveText('Card 1 of 3')
  })

  test('pager Card 1 advance-then-reverse hands into edge rubber-band and springs back @touch', async ({
    page,
  }) => {
    await openLab(page)
    const box = (await page.locator('[data-lab="pager"]').boundingBox())!
    const from = { x: box.x + box.width * 0.45, y: box.y + box.height * 0.5 }
    const w = box.width
    const path = [
      ...Array.from({ length: 6 }, (_, i) => -0.04 * (i + 1)),
      ...Array.from({ length: 16 }, (_, i) => -0.24 + 0.045 * (i + 1)),
    ]

    const samples = await trace(
      page,
      async () => {
        const f = await finger(page, from)
        for (const [i, share] of path.entries()) {
          await page.waitForTimeout(20)
          await f.move({ x: from.x + share * w, y: from.y }, 20 * (i + 1))
        }
        await f.up({ atMs: 20 * (path.length + 1) })
      },
      { selector: '[data-lab="card-0"]' }
    )
    skipIfSlow(samples)
    const drag = samples.filter((s) => s.finger)
    const x0 = samples[0].disc.x
    const minOffset = Math.min(...drag.map((s) => s.disc.x - x0))
    const maxOffset = Math.max(...drag.map((s) => s.disc.x - x0))
    expect(minOffset).toBeLessThan(-40)
    expect(maxOffset).toBeGreaterThan(4)
    expect(maxOffset).toBeLessThan(w * 0.22 + 3)

    await expect(page.getByRole('status')).toHaveText('Card 1 of 3')
    const xEnd = samples[samples.length - 1].disc.x
    expect(Math.abs(xEnd - x0)).toBeLessThan(2)
  })

  test('bottom sheet pulls closed smoothly from scrollTop === 0 and reverses mid-flight @touch', async ({
    page,
  }) => {
    await openLab(page)
    await page.evaluate(() => window.scrollTo(0, 220))
    const scrollBefore = await page.evaluate(() => window.scrollY)

    await page.getByRole('button', { name: 'Open sheet' }).tap()
    const sheet = page.locator('[data-lab="sheet"]')
    await expect(sheet).toBeVisible()
    await page.waitForTimeout(550)

    const sheetBox = (await sheet.boundingBox())!
    const scrollerBox = (await page
      .locator('[data-lab="sheet-scroller"]')
      .boundingBox())!
    const pullFrom = {
      x: scrollerBox.x + scrollerBox.width / 2,
      y: scrollerBox.y + 30,
    }
    const pullTo = {
      x: pullFrom.x,
      y: Math.min(
        page.viewportSize()!.height - 20,
        pullFrom.y + sheetBox.height * 0.62
      ),
    }

    const closeSamples = await trace(
      page,
      () => swipe(page, pullFrom, pullTo, 380),
      { selector: '[data-lab="sheet"]' }
    )
    skipIfSlow(closeSamples)
    checkTrace(closeSamples, {
      axis: 'y',
      direction: 1,
      travel: sheetBox.height,
      follow: 'disc',
    })
    await expect(sheet).toBeHidden()
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore)

    // Re-open: pull halfway down and reverse back up inside [0, 1] linear travel.
    await page.getByRole('button', { name: 'Open sheet' }).tap()
    await expect(sheet).toBeVisible()
    await page.waitForTimeout(750)

    const openBox = (await sheet.boundingBox())!
    const headerBox = (await page
      .locator('[data-lab="sheet-header"]')
      .boundingBox())!
    const hFrom = {
      x: headerBox.x + headerBox.width * 0.35,
      y: headerBox.y + headerBox.height / 2,
    }
    const revPath = [
      ...Array.from({ length: 8 }, (_, i) => 20 * (i + 1)),
      ...Array.from({ length: 7 }, (_, i) => 160 - 18 * (i + 1)),
    ]
    const revSamples = await trace(
      page,
      async () => {
        const f = await finger(page, hFrom)
        for (const [i, dy] of revPath.entries()) {
          await page.waitForTimeout(20)
          await f.move({ x: hFrom.x, y: hFrom.y + dy }, 20 * (i + 1))
        }
        await f.up({ atMs: 20 * (revPath.length + 1) })
      },
      { selector: '[data-lab="sheet"]' }
    )
    skipIfSlow(revSamples)
    checkFollowsThroughRest(revSamples, 'y')
    await page.waitForTimeout(550)
    await expect(sheet).toBeVisible()

    // Now trigger a close, catch mid-flight in the lower half of the sheet, and pull 42% back up to commit open.
    await swipe(
      page,
      hFrom,
      { x: hFrom.x, y: hFrom.y + openBox.height * 0.5 },
      220
    )
    await expect
      .poll(async () => (await sheet.boundingBox())!.y, {
        intervals: [10],
        timeout: 1500,
      })
      .toBeGreaterThan(openBox.y + openBox.height * 0.45)

    const catchBox = (await sheet.boundingBox())!
    const vh = page.viewportSize()!.height
    // Aim near the bottom of the viewport so the falling top rim cannot pass the touch before CDP dispatches it.
    const catchFrom = {
      x: catchBox.x + catchBox.width * 0.4,
      y: vh - 48,
    }
    const upTravel = openBox.height * 0.42
    const upStep = upTravel / 8
    const catchSamples = await trace(
      page,
      async () => {
        const f = await finger(page, catchFrom)
        for (let i = 1; i <= 8; i++) {
          await page.waitForTimeout(20)
          await f.move({ x: catchFrom.x, y: catchFrom.y - upStep * i }, 20 * i)
        }
        await f.up({ atMs: 180 })
      },
      { selector: '[data-lab="sheet"]' }
    )
    skipIfSlow(catchSamples)
    const claimIdx = catchSamples.findIndex(
      (s) => s.finger && Math.abs(s.finger.y - catchFrom.y) > 10
    )
    expect(claimIdx).toBeGreaterThan(0)
    if (claimIdx > 0) {
      const prevFingerY = catchSamples[claimIdx - 1].finger?.y ?? catchFrom.y
      const fingerStep = Math.abs(
        catchSamples[claimIdx].finger!.y - prevFingerY
      )
      const snap = Math.abs(
        catchSamples[claimIdx].disc.y - catchSamples[claimIdx - 1].disc.y
      )
      expect(snap).toBeLessThan(fingerStep + 24)
    }
    checkFollowsThroughRest(catchSamples.slice(claimIdx), 'y')
    await expect(sheet).toBeVisible()
    const finalBox = (await sheet.boundingBox())!
    expect(Math.abs(finalBox.y - openBox.y)).toBeLessThan(2)
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore)
  })
})
