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
