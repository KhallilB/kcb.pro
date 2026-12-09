import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  at,
  checkTrace,
  finger,
  framesTooSlow,
  RECORD_AFTER_LIFT_MS,
  skipIfSlow,
  native,
  swipe,
  trace,
  type Gesture,
  type Point,
  type TraceSample,
} from './touch'

test('an upward drag leaves kbui open @touch', async ({ page }) => {
  await page.goto('/work/kbui')
  await expect(page.locator('[data-part="root"][data-live]')).toBeAttached()
  await swipe(page, at(page, 0.5, 0.75), at(page, 0.5, 0.25), 300)
  await page.waitForTimeout(600)
  await expect(page).toHaveURL(/\/work\/kbui$/)
})

/** Open drags never start on the bio toggle or the contact links. */
async function expectOpenStart(page: Page, p: Point) {
  const excluded = await page.evaluate(
    ({ x, y }) =>
      !!document
        .elementFromPoint(x, y)
        ?.closest("[data-part='line'] a, [data-part='rim']"),
    p
  )
  expect(excluded).toBe(false)
}

async function home(page: Page) {
  await page.goto('/')
  await expect(page.locator('[data-part="root"][data-live]')).toBeAttached()
}

test('foundations: no tap flash, manipulation on root, overscroll none @touch', async ({
  page,
}) => {
  await page.goto('/work/waveboard')
  const style = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement)
    return {
      tap: CSS.supports('-webkit-tap-highlight-color', 'transparent')
        ? root.getPropertyValue('-webkit-tap-highlight-color')
        : 'rgba(0, 0, 0, 0)',
      action: root.touchAction,
      html: root.overscrollBehaviorY,
      body: getComputedStyle(document.body).overscrollBehaviorY,
    }
  })
  expect(style).toEqual({
    tap: 'rgba(0, 0, 0, 0)',
    action: 'manipulation',
    html: 'none',
    body: 'none',
  })
  await page.getByRole('button', { name: 'Ride the waves' }).tap()
  const game = page.locator('.crest-game')
  await expect(game).toBeVisible()
  await expect(game).toHaveCSS('touch-action', 'none')
})

test('a tapped filmstrip button keeps no hover style @touch', async ({
  page,
}, testInfo) => {
  // Playwright Firefox cannot emulate a device without hover.
  test.skip(testInfo.project.name === 'mobile-firefox')
  await page.goto('/work/kbui/look')
  const next = page.getByRole('button', { name: 'Next shot' })
  await next.tap()
  const thumb = page
    .locator('[data-part="thumbnails"] button:not([aria-current])')
    .first()
  const bg = (loc: typeof next) =>
    loc.evaluate((el) => getComputedStyle(el).backgroundColor)
  expect(await bg(next)).toBe(await bg(thumb))
})

test('swipe helper delivers a touch sequence @touch', async ({ page }) => {
  await page.goto('/work/kbui/look')
  await page.evaluate(() => {
    const w = window as unknown as { moves: number }
    w.moves = 0
    document.addEventListener('touchmove', () => w.moves++)
  })
  await swipe(page, at(page, 0.5, 0.45), at(page, 0.5, 0.7))
  expect(
    await page.evaluate(() => (window as unknown as { moves: number }).moves)
  ).toBe(12)
})

test('drag down closes a project @touch', async ({ page }) => {
  await page.goto('/work/kbui')
  await expect(page.locator('[data-part="root"][data-live]')).toBeAttached()
  // Starts on the field's margin: the playground iframe below keeps its own touches.
  await swipe(page, at(page, 0.5, 0.12), at(page, 0.5, 0.6), 500)
  await expect(page).toHaveURL(/\/$/)
})

test('drag down at the top of Read closes @touch', async ({ page }) => {
  await page.goto('/work/kbui/read')
  await expect(page.locator('[data-part="root"][data-live]')).toBeAttached()
  await swipe(page, at(page, 0.5, 0.36), at(page, 0.5, 0.83), 500)
  await expect(page).toHaveURL(/\/$/)
})

test('a fast short flick closes @touch', async ({ page }) => {
  await page.goto('/work/kbui')
  await expect(page.locator('[data-part="root"][data-live]')).toBeAttached()
  await swipe(page, at(page, 0.5, 0.12), at(page, 0.5, 0.26), 80)
  await expect(page).toHaveURL(/\/$/)
})

test('sliding the eclipse down opens Waveboard @touch', async ({ page }) => {
  await home(page)
  const from = at(page, 0.5, 0.3)
  await expectOpenStart(page, from)
  await swipe(page, from, at(page, 0.5, 0.7), 400)
  await expect(page).toHaveURL(/\/work\/waveboard$/)
  await expect(page.locator('[data-part="back"]')).toBeFocused()
})

test('sliding the eclipse up opens kbui @touch', async ({ page }) => {
  await home(page)
  const from = at(page, 0.5, 0.7)
  await expectOpenStart(page, from)
  await swipe(page, from, at(page, 0.5, 0.3), 400)
  await expect(page).toHaveURL(/\/work\/kbui$/)
})

test('a short slide springs back @touch', async ({ page }) => {
  await home(page)
  const from = at(page, 0.5, 0.3)
  await expectOpenStart(page, from)
  await swipe(page, from, at(page, 0.5, 0.37), 600)
  await page.waitForTimeout(300)
  await expect(page).toHaveURL(/\/$/)
})

test('a cancelled drag on a link does not follow it @touch', async ({
  page,
}) => {
  await page.goto('/work/kbui')
  await expect(page.locator('[data-part="root"][data-live]')).toBeAttached()
  const look = page.getByRole('link', { name: 'Look' })
  const box = (await look.boundingBox())!
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await swipe(page, from, { x: from.x, y: from.y + 40 }, 600, { click: true })
  await page.waitForTimeout(300)
  await expect(page).toHaveURL(/\/work\/kbui$/)
})

test('a sideways swipe changes the view without a new history entry @touch', async ({
  page,
}) => {
  await page.goto('/work/kbui')
  await expect(page.locator('[data-part="root"][data-live]')).toBeAttached()
  const entries = await page.evaluate(() => history.length)
  // Starts on the field's margin: the playground iframe below keeps its own touches.
  await swipe(page, at(page, 0.85, 0.12), at(page, 0.15, 0.12), 400)
  await expect(page).toHaveURL(/\/work\/kbui\/look$/)
  expect(await page.evaluate(() => history.length)).toBe(entries)
})

test('a gallery swipe changes the shot and counter @touch', async ({
  page,
}) => {
  await page.goto('/work/kbui/look')
  const counter = page.getByRole('status').filter({ hasText: '/ 3' })
  await expect(counter).toContainText('1 / 3')
  const strip = page.locator('[data-part="strip"]:visible')
  const box = (await strip.boundingBox())!
  const y = box.y + box.height / 2
  const x = box.x + box.width / 2
  if (native(page)) await swipe(page, { x: x + 100, y }, { x: x - 100, y }, 400)
  // Synthetic touches cannot drive native scrolling, so scroll the strip itself.
  else
    await strip.evaluate((el) =>
      el.scrollBy({ left: el.clientWidth, behavior: 'smooth' })
    )
  await expect(counter).toContainText('2 / 3')
  await expect(page).toHaveURL(/\/work\/kbui\/look$/)
})

test('wrapping jumps without scrolling past every shot @touch', async ({
  page,
}) => {
  await page.goto('/work/kbui/look')
  const counter = page.getByRole('status').filter({ hasText: '/ 3' })
  const strip = page.locator('[data-part="strip"]:visible')
  await strip.evaluate((el) => {
    const seen: number[] = []
    ;(window as unknown as { seen: number[] }).seen = seen
    el.addEventListener('scroll', () => seen.push(el.scrollLeft))
  })
  await page.getByRole('button', { name: 'Previous shot' }).tap()
  await expect(counter).toContainText('3 / 3')
  const width = await strip.evaluate((el) => el.clientWidth)
  await expect
    .poll(() => strip.evaluate((el) => el.scrollLeft))
    .toBeGreaterThanOrEqual(width * 2 - 1)
  const seen = await page.evaluate(
    () => (window as unknown as { seen: number[] }).seen
  )
  // An instant wrap lands in one scroll event, not a pass through shot 2.
  expect(seen.some((x) => x > width * 0.4 && x < width * 1.6)).toBe(false)
})

// The follower ends where the finger's travel ends, so progress units match pixels.
const fit = (samples: TraceSample[], g: Gesture): Gesture => ({
  ...g,
  travel: samples[samples.length - 1].disc.x,
})

test('checkTrace catches a reversal, a jump, a snap back and a slow settle @touch', () => {
  const g = { axis: 'y', direction: 1, travel: 400, follow: 'disc' } as const
  // 20 drag frames at 20 px, a lift, then settling; disc x follows finger y 1:1.
  const make = (disc: (i: number) => number, frames = 140): TraceSample[] =>
    Array.from({ length: frames }, (_, i) => ({
      t: i * 16,
      finger: i < 20 ? { x: 0, y: i * 20 } : null,
      disc: { x: disc(i), y: 0 },
      wipe: null,
    }))
  const clean = (i: number) =>
    i < 20 ? i * 20 : 380 + 20 * (1 - Math.exp(-(i - 20) / 6))
  expect(() => checkTrace(make(clean), fit(make(clean), g))).not.toThrow()
  const reversal = (i: number) => (i === 5 ? 60 : clean(i))
  const jump = (i: number) => (i >= 5 && i < 20 ? clean(i) + 60 : clean(i))
  const snap = (i: number) => (i === 20 ? 100 : clean(i))
  const slow = (i: number) => (i < 20 ? i * 20 : 380 + (i - 20) * 0.8)
  const cases: [(i: number) => number, RegExp][] = [
    [reversal, /against the finger/],
    [jump, /jumped/],
    [snap, /release/],
    [slow, /still moving/],
  ]
  for (const [bad, message] of cases)
    expect(() => checkTrace(make(bad), fit(make(bad), g))).toThrow(message)
})

test('checkTrace judges the release against the last input interval @touch', () => {
  const g = { axis: 'y', direction: 1, travel: 400, follow: 'disc' } as const
  // Input every second frame (sparse, like the fallback), disc moves every frame.
  const make = (disc: (i: number) => number, frames = 140): TraceSample[] =>
    Array.from({ length: frames }, (_, i) => ({
      t: i * 16,
      finger: i < 40 ? { x: 0, y: Math.floor(i / 2) * 20 } : null,
      disc: { x: disc(i), y: 0 },
      wipe: null,
    }))
  const smooth = (i: number) =>
    i < 40 ? Math.max(0, i - 1) * 10 : 380 + 60 * (1 - Math.exp(-(i - 39) / 6))
  const forward = (i: number) => (i >= 40 ? smooth(i) + 20 : smooth(i))
  const back = (i: number) => (i === 40 ? 300 : smooth(i))
  expect(() => checkTrace(make(forward), fit(make(forward), g))).toThrow(
    /release/
  )
  expect(() => checkTrace(make(back), fit(make(back), g))).toThrow(/release/)
})

test('framesTooSlow counts the release frame the release rule judges @touch', () => {
  // Drag frames every 16 ms; only the frame that ends at the lift varies.
  const make = (liftGap: number): TraceSample[] =>
    Array.from({ length: 40 }, (_, i) => ({
      t: i < 20 ? i * 16 : 19 * 16 + liftGap + (i - 20) * 16,
      finger: i < 20 ? { x: 0, y: i * 20 } : null,
      disc: { x: i * 20, y: 0 },
      wipe: null,
    }))
  expect(framesTooSlow(make(40))).toBe(false)
  expect(framesTooSlow(make(103))).toBe(true)
})

test('checkTrace judges a long release frame by its speed @touch', () => {
  const g = { axis: 'y', direction: 1, travel: 400, follow: 'disc' } as const
  // 20 drag frames at 1.25 px/ms, then a 40 ms release frame moving at `speed`.
  const make = (speed: number): TraceSample[] => {
    const lift = 19 * 16 + 40
    const landed = 380 + speed * 40
    return Array.from({ length: 100 }, (_, i) => ({
      t: i < 20 ? i * 16 : lift + (i - 20) * 16,
      finger: i < 20 ? { x: 0, y: i * 20 } : null,
      disc: {
        x: i < 20 ? i * 20 : landed + 20 * (1 - Math.exp(-(i - 20) / 6)),
        y: 0,
      },
      wipe: null,
    }))
  }
  expect(() => checkTrace(make(1.25), fit(make(1.25), g))).not.toThrow()
  expect(() => checkTrace(make(2.5), fit(make(2.5), g))).toThrow(/release/)
})

test('checkTrace fails a disc frozen during the drag then springing open after lift @touch', () => {
  const g = { axis: 'y', direction: 1, travel: 400, follow: 'disc' } as const
  const frozen: TraceSample[] = Array.from({ length: 140 }, (_, i) => ({
    t: i * 16,
    finger: i < 20 ? { x: 0, y: i * 20 } : null,
    disc: { x: i < 20 ? 0 : 400 * (1 - Math.exp(-(i - 20) / 6)), y: 0 },
    wipe: null,
  }))
  expect(() => checkTrace(frozen, fit(frozen, g))).toThrow(
    /did not follow the finger/
  )
  const wipe = frozen.map((s) => ({ ...s, wipe: s.disc.x / 400 }))
  expect(() => checkTrace(wipe, { ...g, follow: 'wipe' })).toThrow(
    /did not follow the finger/
  )
})

test('checkTrace fails a disc still moving near the settle bound in any frame phase @touch', () => {
  const frame = 16.6
  const liftAt = 19 * frame + 5
  const movingFrames = Math.floor(1100 / frame)
  // The disc ends where the finger's travel ends, so progress units match pixels.
  const g = {
    axis: 'y',
    direction: 1,
    travel: 380 + 2 * movingFrames,
    follow: 'disc',
  } as const
  for (const phase of [1, 8, 15]) {
    // 20 drag frames, then 2 px per frame until about 1100 ms; samples end where the recorder stops.
    const samples: TraceSample[] = []
    for (let i = 0; ; i++) {
      const t = i < 20 ? i * frame : liftAt + phase + (i - 20) * frame
      if (i >= 20 && t > liftAt + RECORD_AFTER_LIFT_MS) break
      samples.push({
        t,
        finger: i < 20 ? { x: 0, y: i * 20 } : null,
        disc: {
          x: i < 20 ? i * 20 : 380 + 2 * Math.min(i - 20, movingFrames),
          y: 0,
        },
        wipe: null,
      })
    }
    expect(() => checkTrace(samples, g), `phase ${phase}`).toThrow(
      /still moving/
    )
  }
})

test('checkTrace fails when the follower never moves @touch', () => {
  const still: TraceSample[] = Array.from({ length: 60 }, (_, i) => ({
    t: i * 16,
    finger: i < 20 ? { x: 0, y: i * 20 } : null,
    disc: { x: 5, y: 5 },
    wipe: null,
  }))
  expect(() =>
    checkTrace(still, {
      axis: 'y',
      direction: 1,
      travel: 400,
      follow: 'disc',
    })
  ).toThrow(/never moved/)
})

test('a mouse drag on an open project starts nothing', async ({ page }) => {
  await page.goto('/work/kbui')
  await expect(page.locator('[data-part="root"][data-live]')).toBeAttached()
  await page.mouse.move(640, 100)
  await page.mouse.down()
  await page.mouse.move(640, 500, { steps: 10 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  await expect(page).toHaveURL(/\/work\/kbui$/)
})

test('a mouse drag on the home disc opens nothing', async ({ page }) => {
  await home(page)
  const from = at(page, 0.5, 0.5)
  await expectOpenStart(page, from)
  // Wide screens open the first field with a rightward drag.
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 460, from.y, { steps: 10 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  await expect(page).toHaveURL(/\/$/)
})

// A loaded Mac can paint slowly for a moment, so retry there; Linux skips instead (skipIfSlow).
test.describe('smooth traces', () => {
  test.describe.configure({ retries: process.platform === 'darwin' ? 2 : 0 })

  test('opening by slide stays smooth @touch', async ({ page }) => {
    await home(page)
    const from = at(page, 0.5, 0.3)
    await expectOpenStart(page, from)
    const samples = await trace(
      page,
      () => swipe(page, from, at(page, 0.5, 0.7), 400),
      'disc'
    )
    skipIfSlow(samples)
    // The phone layout's slot-0 travel: half the height plus 0.62 of the disc radius.
    const travel = await page.evaluate(
      () =>
        innerHeight / 2 + 0.62 * Math.min(innerWidth * 0.65, innerHeight * 0.36)
    )
    checkTrace(samples, { axis: 'y', direction: 1, travel, follow: 'disc' })
    await expect(page).toHaveURL(/\/work\/waveboard$/)
  })

  test('a slide reversed through rest stays with the finger @touch', async ({
    page,
  }) => {
    await home(page)
    const from = at(page, 0.5, 0.45)
    await expectOpenStart(page, from)
    // Down a fifth of the screen, then up through the start to 0.3 the other way.
    const h = page.viewportSize()!.height
    const path = [
      ...Array.from({ length: 8 }, (_, i) => 0.025 * (i + 1)),
      ...Array.from({ length: 20 }, (_, i) => 0.2 - 0.025 * (i + 1)),
    ]
    const samples = await trace(
      page,
      async () => {
        const f = await finger(page, from)
        for (const [i, share] of path.entries()) {
          await page.waitForTimeout(20)
          await f.move({ x: from.x, y: from.y + share * h }, 20 * (i + 1))
        }
        await f.up({ atMs: 20 * (path.length + 1) })
      },
      'disc'
    )
    skipIfSlow(samples)
    checkFollowsThroughRest(samples)
    await expect(page).toHaveURL(/\/work\/kbui$/)
  })

  test('closing Waveboard by sliding up stays smooth @touch', async ({
    page,
  }) => {
    await page.goto('/work/waveboard')
    await expect(page.locator('[data-part="root"][data-live]')).toBeAttached()
    const travel = await page.evaluate(
      () =>
        innerHeight / 2 + 0.62 * Math.min(innerWidth * 0.65, innerHeight * 0.36)
    )
    const samples = await trace(
      page,
      () => swipe(page, at(page, 0.5, 0.75), at(page, 0.5, 0.35), 400),
      'disc'
    )
    skipIfSlow(samples)
    checkTrace(samples, { axis: 'y', direction: -1, travel, follow: 'disc' })
    await expect(page).toHaveURL(/\/$/)
  })

  test('closing by drag stays smooth @touch', async ({ page }) => {
    await page.goto('/work/kbui')
    await expect(page.locator('[data-part="root"][data-live]')).toBeAttached()
    const samples = await trace(
      page,
      () => swipe(page, at(page, 0.5, 0.12), at(page, 0.5, 0.6), 400),
      'disc'
    )
    skipIfSlow(samples)
    const height = await page.evaluate(() => innerHeight)
    checkTrace(samples, {
      axis: 'y',
      direction: 1,
      travel: 0.45 * height,
      follow: 'disc',
    })
    await expect(page).toHaveURL(/\/$/)
  })

  test('a phase swipe stays smooth @touch', async ({ page }) => {
    await page.goto('/work/kbui')
    await expect(page.locator('[data-part="root"][data-live]')).toBeAttached()
    const samples = await trace(
      page,
      () => swipe(page, at(page, 0.85, 0.12), at(page, 0.15, 0.12), 400),
      'wipe'
    )
    skipIfSlow(samples)
    const stageWidth = await page
      .locator('[data-stage]:not([inert])')
      .evaluate((el) => el.getBoundingClientRect().width)
    checkTrace(samples, {
      axis: 'x',
      direction: -1,
      travel: 0.6 * stageWidth,
      follow: 'wipe',
    })
    await expect(page).toHaveURL(/\/work\/kbui\/look$/)
  })
})

/** The disc's offset tracks the finger's on one line through the turn: a stall at rest leaves it behind. */
function checkFollowsThroughRest(samples: TraceSample[]) {
  const drag = samples.filter((s) => s.finger)
  const [f0, d0] = [drag[0].finger!.y, drag[0].disc.y]
  const f = drag.map((s) => s.finger!.y - f0)
  const d = drag.map((s) => s.disc.y - d0)
  const k =
    f.reduce((a, fi, i) => a + fi * d[i], 0) /
    f.reduce((a, fi) => a + fi * fi, 0)
  expect(k).toBeGreaterThan(0.8)
  expect(k).toBeLessThan(1.2)
  let [before, now] = [0, 0]
  for (let i = 1; i < drag.length; i++) {
    const step = Math.abs(f[i] - f[i - 1])
    if (step > 0) [before, now] = [now, step]
    const lag = Math.abs(d[i] - k * f[i])
    if (lag > Math.max(before, now) + 4)
      throw new Error(
        `disc ${lag.toFixed(1)} px off the finger at t=${drag[i].t.toFixed(0)} ms (finger ${f[i].toFixed(0)} px)`
      )
  }
}
