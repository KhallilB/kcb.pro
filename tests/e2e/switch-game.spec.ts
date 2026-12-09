import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { swipe } from './touch'

// Solve any full-rank Linked Switches board strictly from its accessible DOM.
async function solveCurrentBoard(page: Page) {
  const switches = page.getByRole('switch')
  const count = await switches.count()
  const masks = Array.from({ length: count }, (_, i) => 1 << i)
  let startMask = 0

  for (let i = 0; i < count; i++) {
    const sw = switches.nth(i)
    const checked = (await sw.getAttribute('aria-checked')) === 'true'
    if (checked) startMask |= 1 << i
    const label = (await sw.getAttribute('aria-label')) ?? ''
    const afterLinked = label.split('linked to')[1] ?? ''
    for (const match of afterLinked.matchAll(/\d+/g)) {
      const neighbor = Number(match[0]) - 1
      masks[i] |= 1 << neighbor
    }
  }

  const goal = (1 << count) - 1
  for (let sub = 0; sub < 1 << count; sub++) {
    let state = startMask
    for (let i = 0; i < count; i++) {
      if (sub & (1 << i)) state ^= masks[i]
    }
    if (state === goal) {
      const flips: number[] = []
      for (let i = 0; i < count; i++) {
        if (sub & (1 << i)) flips.push(i)
      }
      return flips
    }
  }
  throw new Error('Board had no solution from accessible wiring')
}

test('kbui hides puzzle controls until opened, preserves the playground, and plays via keyboard and pointer', async ({
  page,
}) => {
  await page.goto('/work/kbui')
  const launcher = page.getByRole('button', { name: 'Play linked switches' })
  await expect(launcher).toBeVisible()
  await expect(
    page.getByRole('group', { name: 'Linked switches' })
  ).toHaveCount(0)
  const playground = page.locator('iframe[title="kbui playground"]')
  await expect(playground).toBeVisible()

  await launcher.click()
  await expect(
    page.getByRole('group', { name: 'Linked switches' })
  ).toBeVisible()

  // Wait for opening reveal to finish before checking hover stroke thickening.
  await expect(page.locator('.switch-game')).toHaveAttribute(
    'data-phase',
    'ready'
  )
  const s1 = page.getByRole('switch', { name: /Switch 1,/ })
  await s1.hover()
  const activeWire = page.locator('.switch-wire[data-active="true"]').first()
  await expect(activeWire).toBeVisible()
  await expect
    .poll(async () =>
      parseFloat(
        await activeWire.evaluate((el) => getComputedStyle(el).strokeWidth)
      )
    )
    .toBeGreaterThan(3)
  await expect(activeWire).toHaveCSS('opacity', '1')

  // Clear Board 1 dynamically via keyboard and skip pause with Space.
  const flips = await solveCurrentBoard(page)
  for (const idx of flips) {
    await page.keyboard.press(String(idx + 1))
  }
  await expect(page.getByRole('status')).toContainText('Board 1 cleared at par')
  await page.keyboard.press('Space')
  await expect(page.getByRole('switch')).toHaveCount(4)

  // Escape exits and restores focus to launcher with playground active again.
  await page.keyboard.press('Escape')
  await expect(
    page.getByRole('group', { name: 'Linked switches' })
  ).toHaveCount(0)
  await expect(launcher).toBeFocused()
  await expect(playground).toBeVisible()
})

test.describe('on a 375 px touch screen', () => {
  test.use({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    contextOptions: { reducedMotion: 'reduce' },
  })
  test('seven switches, nested arches and top bar fit inside the 375 px window and drags stay inside the game', async ({
    page,
  }) => {
    await page.goto('/work/kbui')
    await page.getByRole('button', { name: 'Play linked switches' }).tap()
    await expect(page.getByRole('switch')).toHaveCount(3)

    // Dragging down or sideways inside the game neither closes kbui nor changes phase.
    const box = (await page.locator('.switch-game').boundingBox())!
    await swipe(
      page,
      { x: box.x + box.width * 0.5, y: box.y + box.height * 0.3 },
      { x: box.x + box.width * 0.5, y: box.y + box.height + 160 }
    )
    await expect(page).toHaveURL(/\/work\/kbui$/)
    await expect(page.locator('.switch-game')).toBeVisible()

    await swipe(
      page,
      { x: box.x + box.width * 0.85, y: box.y + box.height * 0.5 },
      { x: box.x + box.width * 0.1, y: box.y + box.height * 0.5 }
    )
    await expect(page).toHaveURL(/\/work\/kbui$/)
    await expect(page.locator('.switch-game')).toBeVisible()

    // Advance through Boards 1–14 using only accessible DOM wiring to reach the 7-switch tier (Board 15).
    for (let board = 1; board <= 14; board++) {
      const flips = await solveCurrentBoard(page)
      for (const idx of flips) {
        await page.keyboard.press(String(idx + 1))
      }
      await page.keyboard.press('Space')
    }

    await expect(page.getByLabel('Board 15')).toBeVisible()
    const switches = page.getByRole('switch')
    await expect(switches).toHaveCount(7)

    const winBox = (await page
      .locator('[data-stage="kbui"] [data-part="window"]')
      .boundingBox())!
    const hudBox = (await page.locator('.switch-hud').boundingBox())!
    const svgBox = (await page.locator('.switch-svg').boundingBox())!

    expect(hudBox.y).toBeGreaterThanOrEqual(winBox.y - 1)
    expect(svgBox.y).toBeGreaterThanOrEqual(hudBox.y + hudBox.height - 1)
    expect(svgBox.y + svgBox.height).toBeLessThanOrEqual(
      winBox.y + winBox.height + 1
    )

    for (let i = 0; i < 7; i++) {
      const swBox = (await switches.nth(i).boundingBox())!
      expect(swBox.width).toBeGreaterThanOrEqual(44)
      expect(swBox.x).toBeGreaterThanOrEqual(winBox.x - 1)
      expect(swBox.x + swBox.width).toBeLessThanOrEqual(
        winBox.x + winBox.width + 1
      )
    }

    const wireBounds = await page.locator('.switch-wire').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect()
        return { top: r.top, bottom: r.bottom }
      })
    )
    expect(wireBounds.length).toBeGreaterThanOrEqual(6)
    for (const w of wireBounds) {
      expect(w.top).toBeGreaterThanOrEqual(hudBox.y + hudBox.height - 1)
      expect(w.bottom).toBeLessThanOrEqual(winBox.y + winBox.height + 1)
    }
  })
})

test('storage respects existing consent without touching wave_best, and analytics tags kbui events', async ({
  page,
}) => {
  const posted: string[] = []
  await page.route('**/api/game-events', async (route) => {
    const event = route.request().headers()['x-game-event']
    if (event) posted.push(event)
    await route.fulfill({ status: 204 })
  })

  await page.addInitScript(() => {
    localStorage.setItem('game_choice', 'share')
    localStorage.setItem('wave_best', '42')
  })
  await page.goto('/work/kbui')
  await page.getByRole('button', { name: 'Play linked switches' }).click()
  await expect(page.locator('.switch-game')).toHaveAttribute(
    'data-phase',
    'ready'
  )

  // Make a move and reset, then solve Board 1.
  await page.keyboard.press('1')
  await page.getByRole('button', { name: 'Reset board' }).click()
  const flips = await solveCurrentBoard(page)
  for (const idx of flips) {
    await page.keyboard.press(String(idx + 1))
  }
  await expect(page.getByLabel('Best 1')).toBeVisible()

  expect(posted).toEqual([
    'switch-open-pointer',
    'switch-reset',
    'switch-clear',
  ])
  const stored = await page.evaluate(() => ({
    wave: localStorage.getItem('wave_best'),
    kbui: localStorage.getItem('kbui_best'),
  }))
  expect(stored.wave).toBe('42')
  expect(stored.kbui).toBe('1')
})

test('the kbui launcher idles with a click-clack, toggles on hover, and stops during play', async ({
  page,
}) => {
  await page.goto('/work/kbui')
  const launcher = page.getByRole('button', { name: 'Play linked switches' })
  const thumb = launcher.locator('circle')
  await expect(thumb).toHaveCSS('animation-name', 'switch-invitation')

  // Headless Firefox on Linux reports (hover: hover) false, so the hover rule never applies.
  if (await page.evaluate(() => matchMedia('(hover: hover)').matches)) {
    await launcher.hover()
    await expect(thumb).toHaveCSS('animation-name', 'none')
    await expect
      .poll(async () =>
        parseFloat(
          await thumb.evaluate((el) => getComputedStyle(el).fillOpacity)
        )
      )
      .toBeLessThan(0.1)
  }

  await launcher.click()
  await expect(page.locator('.switch-game')).toHaveAttribute(
    'data-phase',
    'ready'
  )
  await expect(
    page.getByRole('button', { name: 'Close switch puzzle' }).locator('circle')
  ).toHaveCSS('animation-name', 'none')
})
