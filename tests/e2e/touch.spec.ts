import { test, expect } from '@playwright/test'
import { swipe } from './touch'

test('foundations: no tap flash, manipulation on root, overscroll none @touch', async ({
  page,
}) => {
  await page.goto('/work/waveboard')
  const style = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement)
    return {
      tap: root.getPropertyValue('-webkit-tap-highlight-color'),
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
}) => {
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
  await swipe(page, { x: 200, y: 400 }, { x: 200, y: 600 })
  expect(
    await page.evaluate(() => (window as unknown as { moves: number }).moves)
  ).toBe(12)
})

test('drag down closes a project @touch', async ({ page }) => {
  await page.goto('/work/kbui')
  await expect(page.locator('[data-part="root"][data-live]')).toBeAttached()
  // Starts on the field's margin: the playground iframe below keeps its own touches.
  await swipe(page, { x: 195, y: 100 }, { x: 195, y: 500 }, 500)
  await expect(page).toHaveURL(/\/$/)
})

test('drag down at the top of Read closes @touch', async ({ page }) => {
  await page.goto('/work/kbui/read')
  await expect(page.locator('[data-part="root"][data-live]')).toBeAttached()
  await swipe(page, { x: 195, y: 300 }, { x: 195, y: 700 }, 500)
  await expect(page).toHaveURL(/\/$/)
})

test('a fast short flick closes @touch', async ({ page }) => {
  await page.goto('/work/kbui')
  await expect(page.locator('[data-part="root"][data-live]')).toBeAttached()
  await swipe(page, { x: 195, y: 100 }, { x: 195, y: 220 }, 80)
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
  await swipe(page, from, { x: from.x, y: from.y + 40 }, 600)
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
  await swipe(page, { x: 330, y: 100 }, { x: 60, y: 100 }, 400)
  await expect(page).toHaveURL(/\/work\/kbui\/look$/)
  expect(await page.evaluate(() => history.length)).toBe(entries)
})

test('a gallery swipe changes the shot and counter @touch', async ({
  page,
}) => {
  await page.goto('/work/kbui/look')
  const counter = page.getByRole('status').filter({ hasText: '/ 3' })
  await expect(counter).toHaveText('1 / 3')
  const strip = page.locator('[data-part="strip"]:visible')
  const box = (await strip.boundingBox())!
  const y = box.y + box.height / 2
  const x = box.x + box.width / 2
  await swipe(page, { x: x + 100, y }, { x: x - 100, y }, 400)
  await expect(counter).toHaveText('2 / 3')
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
  await expect(counter).toHaveText('3 / 3')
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
