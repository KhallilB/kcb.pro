import { test, expect } from './fixtures'
import { finger } from './touch'

test('the clicked wave ripples and travels into the board before the first pearl scores', async ({
  page,
}) => {
  await page.goto('/work/waveboard')
  const launch = page.getByRole('button', { name: 'Ride the waves' })
  await expect(launch).toBeVisible()
  await page.clock.install({ time: new Date('2026-01-01T12:00:00') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01'))
  const initial = await launch.locator('path').first().getAttribute('d')
  await launch
    .locator('path')
    .first()
    .evaluate((path) => {
      const animation = path.getAnimations()[0]
      const timing = animation.effect!.getTiming()
      animation.pause()
      animation.currentTime =
        Number(timing.delay) + Number(timing.duration) * 0.08
    })
  // The icon's swell runs in real time; hold it at rest so the box cannot drift.
  await launch.evaluate((el) => {
    for (const a of el.getAnimations({ subtree: true }))
      if ((a as CSSAnimation).animationName === 'wave-swell') {
        a.pause()
        a.currentTime = 0
      }
  })
  const source = await launch.locator('path').first().boundingBox()
  await launch.press('Enter')
  const wave = page.locator('.crest-transfer path').first()
  const start = await wave.boundingBox({ timeout: 1000 })
  expect(start!.x).toBeCloseTo(source!.x, 0)
  expect(start!.y).toBeCloseTo(source!.y, 0)
  await page.clock.runFor(220)
  expect(await wave.getAttribute('d')).not.toBe(initial)
  const moving = await wave.boundingBox()
  expect(moving!.width).toBeGreaterThan(start!.width)
  expect(moving!.y).toBeLessThan(start!.y)
  await expect(page.getByLabel('Round score')).toHaveCount(0)
  await page.clock.runFor(1000)
  await expect(wave).toHaveCount(0)
  await expect(page.getByLabel('Round score')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Move up' })).toBeVisible()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByLabel('Round score')).toHaveText('0')
  const upper = page.locator('.crest-water [data-icon] path').first()
  const resting = await upper.getAttribute('d')
  await page.clock.runFor(320)
  expect(await upper.getAttribute('d')).not.toBe(resting)
  await page.clock.runFor(630)
  await expect(page.getByLabel('Round score')).toHaveText('1')
  await expect(page.locator('.wave-ring[data-caught]')).toHaveCSS(
    'animation-name',
    'wave-swallow'
  )
  await expect(page.locator('.wave-current')).toHaveCSS(
    'animation-name',
    'wave-tick-in'
  )
  await expect(page.locator('.wave-rider')).toHaveCSS(
    'animation-name',
    'wave-fed'
  )
})

test.describe('on a 375 px touch screen', () => {
  test.use({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    contextOptions: { reducedMotion: 'reduce' },
  })
  test('the first tap teaches steering and a reduced-motion round counts each ring once', async ({
    page,
  }) => {
    await page.goto('/work/waveboard')
    const icon = page.getByRole('button', { name: 'Ride the waves' })
    await icon.tap()
    const upper = page.locator('.crest-water [data-icon] path').first()
    const still = await upper.getAttribute('d')
    await expect(page.getByLabel('Round score')).toHaveCount(0)
    await page.getByRole('button', { name: 'Ride the high wave' }).tap()
    await expect(
      page.getByRole('group', { name: 'Steer', exact: true })
    ).toHaveCount(0)
    await expect(page.getByLabel('Round score')).toHaveText('1')
    await expect(page.locator('.wave-ring[data-caught]')).toHaveCSS(
      'opacity',
      '0'
    )
    await expect(page.locator('.wave-current')).toHaveCSS(
      'animation-name',
      'none'
    )
    for (const lane of [
      'low',
      'middle',
      'low',
      'middle',
      'high',
      'low',
      'middle',
      'low',
      'high',
      'middle',
      'high',
    ]) {
      await page.getByRole('button', { name: `Ride the ${lane} wave` }).tap()
    }
    expect(await upper.getAttribute('d')).toBe(still)
    await expect(page.getByLabel('Round score')).toHaveText('12')
    await page.getByRole('button', { name: 'Ride the high wave' }).tap()
    await expect(page.getByLabel('Round score')).toHaveText('13')
    await page.getByRole('button', { name: 'Ride the middle wave' }).tap()
    await page.getByRole('button', { name: 'Play again' }).tap()
    await expect(page.getByLabel('Round score')).toHaveCount(0)
    await page.getByRole('button', { name: 'Ride the low wave' }).tap()
    await expect(page.getByLabel('Round score')).toHaveText('0')
    await page.getByRole('button', { name: 'Ride the middle wave' }).tap()
    await expect(page.getByText('Reef hit. Play again.')).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible()
    const game = await page.locator('.crest-game').boundingBox()
    const score = await page.getByLabel('Round score').boundingBox()
    expect(game!.x + game!.width - score!.x - score!.width).toBeLessThan(16)
    const waves = await page.locator('.crest-water [data-icon]').boundingBox()
    expect(waves!.x).toBeGreaterThan(game!.x + 14)
    expect(waves!.x + waves!.width).toBeLessThan(game!.x + game!.width - 14)
    await page.keyboard.press('Escape')
    await expect(icon).toBeFocused()
  })
})

test('new visitors can play without saving a preference, score or event counts', async ({
  page,
  context,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const events: string[] = []
  await page.route('**/api/game-events', async (route) => {
    events.push(route.request().headers()['x-game-event'])
    await route.fulfill({ status: 204 })
  })
  await page.goto('/work/waveboard')
  const launch = page.getByRole('button', { name: 'Ride the waves' })
  const settings = page.getByRole('button', { name: 'Cookie settings' })
  const notice = page.getByRole('dialog', { name: 'Game cookies' })
  await expect(settings).toHaveCount(0)
  await expect(notice).toHaveCount(0)
  await launch.click()
  await expect(settings).toHaveCount(0)
  await expect(notice).toHaveCount(0)
  await page.getByRole('button', { name: 'Move up' }).click()
  const high = page.getByLabel('Personal best')
  await expect(high).toHaveText('HIGH1')
  expect(events).toEqual([])
  expect(
    await page.evaluate(() => localStorage.getItem('wave_best'))
  ).toBeNull()
  expect(
    await page.evaluate(() => localStorage.getItem('game_choice'))
  ).toBeNull()
  expect(await context.cookies()).toEqual([])

  await page.getByRole('button', { name: 'Back to board' }).click()
  await expect(settings).toHaveCount(0)
  expect(await context.cookies()).toEqual([])
})

test('a local sharing preference saves scores and reports without sending cookies', async ({
  page,
  context,
  baseURL,
}) => {
  await page.addInitScript(() => localStorage.setItem('game_choice', 'share'))
  await context.addCookies([
    { name: 'unrelated', value: 'example', url: baseURL! },
  ])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/work/waveboard')
  await page.clock.install({ time: new Date('2026-01-01T12:00:00') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01'))
  const received = (name: string) =>
    page.waitForResponse(
      (r) =>
        r.url().endsWith('/api/game-events') &&
        r.request().headers()['x-game-event'] === name
    )
  const opened = received('open-keyboard')
  await page.getByRole('button', { name: 'Ride the waves' }).press('Enter')
  const response = await opened
  expect(response.status()).toBe(204)
  expect((await response.request().allHeaders()).cookie).toBeUndefined()
  const started = received('start-auto')
  await page.clock.runFor(1500)
  expect((await started).status()).toBe(204)
  await expect(
    page.getByRole('button', { name: 'Cookie settings' })
  ).toHaveCount(0)
  await page.getByRole('button', { name: 'Ride the high wave' }).click()
  await expect(page.getByLabel('Personal best')).toHaveText('HIGH1')
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('wave_best')))
    .toBe('1')
})

test('a scores-only preference keeps the best score locally across visits', async ({
  page,
  context,
}) => {
  await page.goto('/work/waveboard')
  await page.evaluate(() => localStorage.setItem('game_choice', 'scores'))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(10_000)
  const events: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/api/game-events')) events.push(request.url())
  })

  await page.goto('/work/waveboard')
  const launch = page.getByRole('button', { name: 'Ride the waves' })
  await launch.click()
  await page.getByRole('button', { name: 'Move up' }).click()
  await expect(page.getByLabel('Personal best')).toHaveText('HIGH1')
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('wave_best')))
    .toBe('1')
  expect(await context.cookies()).toEqual([])

  await page.reload()
  await launch.click()
  await page.getByRole('button', { name: 'Move down' }).click()
  await expect(page.getByLabel('Round score')).toHaveText('0')
  await expect(page.getByLabel('Personal best')).toHaveText('HIGH1')
  expect(await page.evaluate(() => localStorage.getItem('wave_best'))).toBe('1')
  expect(events).toEqual([])
})

test('an existing scores-only preference and best migrate together', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: 'game_choice', value: 'scores', url: baseURL! },
    {
      name: 'wave_best',
      value: '12',
      domain: new URL(baseURL!).hostname,
      path: '/work/waveboard',
    },
  ])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/work/waveboard')
  await page.getByRole('button', { name: 'Ride the waves' }).click()

  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('wave_best')))
    .toBe('12')
  expect(await page.evaluate(() => localStorage.getItem('game_choice'))).toBe(
    'scores'
  )
  expect(await context.cookies()).toEqual([])
})

test('a local decline takes precedence over legacy sharing consent', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: 'game_choice', value: 'share', url: baseURL! },
  ])
  await page.addInitScript(() => localStorage.setItem('game_choice', 'decline'))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(10_000)
  const events: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/api/game-events')) events.push(request.url())
  })
  await page.goto('/work/waveboard')
  await page.getByRole('button', { name: 'Ride the waves' }).click()
  await page.getByRole('button', { name: 'Move up' }).click()

  await expect(page.getByLabel('Personal best')).toHaveText('HIGH1')
  expect(events).toEqual([])
  expect(
    await page.evaluate(() => localStorage.getItem('wave_best'))
  ).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('game_choice'))).toBe(
    'decline'
  )
  expect(await context.cookies()).toEqual([])
})

test('blocked localStorage leaves the game and in-memory best playable', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: 'game_choice', value: 'share', url: baseURL! },
  ])
  const events: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/api/game-events')) events.push(request.url())
  })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage is blocked', 'SecurityError')
      },
    })
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(10_000)
  await page.goto('/work/waveboard')
  await page.getByRole('button', { name: 'Ride the waves' }).click()
  await page.getByRole('button', { name: 'Move up' }).click()

  await expect(page.getByLabel('Personal best')).toHaveText('HIGH1')
  expect(events).toEqual([])
  expect((await context.cookies()).map((cookie) => cookie.name)).toEqual([
    'game_choice',
  ])
})

test('an opted-in visitor can score when event reporting is offline', async ({
  page,
  context,
}) => {
  await page.addInitScript(() => localStorage.setItem('game_choice', 'share'))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(10_000)
  await page.goto('/work/waveboard')
  const launch = page.getByRole('button', { name: 'Ride the waves' })
  await expect(launch).toBeVisible()

  await context.setOffline(true)
  const failed = page.waitForEvent('requestfailed', (request) =>
    request.url().endsWith('/api/game-events')
  )
  await launch.press('Enter')
  expect((await failed).headers()['x-game-event']).toBe('open-keyboard')
  await page.getByRole('button', { name: 'Move up' }).click()
  await expect(page.getByLabel('Personal best')).toHaveText('HIGH1')
  await expect(page.getByLabel('Round score')).toHaveText('1')
})

test('the built preview enforces the game event HTTP contract', async ({
  request,
  baseURL,
}) => {
  const endpoint = '/api/game-events'
  const headers = {
    origin: baseURL!,
    'X-Game-Event': 'reef',
  }

  const wrongMethod = await request.get(endpoint)
  expect(wrongMethod.status()).toBe(405)
  expect(wrongMethod.headers().allow).toBe('POST')
  expect(
    (
      await request.post(endpoint, {
        headers: { 'X-Game-Event': 'reef' },
      })
    ).status()
  ).toBe(403)
  expect(
    (
      await request.post(endpoint, {
        headers: { ...headers, origin: 'https://other.example' },
      })
    ).status()
  ).toBe(403)
  expect(
    (
      await request.post(endpoint, {
        headers: { ...headers, 'X-Game-Event': 'anything' },
      })
    ).status()
  ).toBe(400)
  expect((await request.post(endpoint, { headers })).status()).toBe(204)
})

test('the wave invitation repeats with a rest and stops during play', async ({
  page,
}) => {
  await page.goto('/work/waveboard/look')
  const icon = page.getByRole('button', { name: 'Ride the waves' })
  const strokes = icon.locator('path')
  await expect(strokes).toHaveCount(3)
  const repeats = await strokes.evaluateAll((paths) =>
    paths.map((path) => {
      const animation = path.getAnimations()[0]
      const timing = animation?.effect?.getTiming()
      return !!timing && timing.iterations === Infinity
    })
  )
  expect(repeats).toEqual([true, true, true])
  const poses = await strokes.first().evaluate((path) => {
    const animation = path.getAnimations()[0]
    const { duration, delay } = animation.effect!.getTiming()
    return [0.08, 0.6, 1.08].map((phase) => {
      animation.currentTime = Number(delay) + Number(duration) * phase
      return new DOMMatrix(getComputedStyle(path).transform).m42
    })
  })
  expect(poses[0]).toBeLessThan(-18)
  expect(poses[1]).toBe(0)
  expect(poses[2]).toBeCloseTo(poses[0])
  await expect(page.getByLabel('Round score')).toHaveCount(0)
  await page.getByRole('button', { name: 'Next shot' }).click()
  await icon.press('Enter')
  await page.keyboard.press('Escape')
  await expect(icon).toBeFocused()
  await expect(
    page.getByRole('button', { name: /Show screenshot 2/ })
  ).toHaveAttribute('aria-current', 'true')
  await icon.press('Enter')
  await expect(
    page.getByRole('button', { name: 'Back to board' })
  ).toBeVisible()
  const closeIcon = page.getByRole('button', { name: 'Close wave game' })
  await expect(closeIcon.locator('path').first()).toHaveCSS(
    'animation-name',
    'none'
  )
  await page.keyboard.press('Escape')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await expect(strokes.first()).toHaveCSS('animation-name', 'none')
})

test('hover sends the strokes sideways over a clear background', async ({
  page,
  browserName,
}) => {
  await page.goto('/work/waveboard')
  const hovers = await page.evaluate(() => matchMedia('(hover: hover)').matches)
  // Headless Firefox on Linux reports (hover: hover) false, so the hover rule never applies.
  test.skip(browserName === 'firefox' && !hovers)
  const icon = page.getByRole('button', { name: 'Ride the waves' })
  const stroke = icon.locator('path').first()
  await icon.hover()
  expect(
    await icon.evaluate((el) => getComputedStyle(el).backgroundColor)
  ).toBe('rgba(0, 0, 0, 0)')
  const offsets = await stroke.evaluate((path) => {
    const swing = path.getAnimations()[0]
    const { delay, duration } = swing.effect!.getTiming()
    return [0.25, 0.75].map((phase) => {
      swing.currentTime = Number(delay) + Number(duration) * phase
      return new DOMMatrix(getComputedStyle(path).transform).m41
    })
  })
  expect(offsets[0]).toBeGreaterThan(0)
  expect(offsets[1]).toBeLessThan(0)
  await page.mouse.move(0, 0)
  await expect(stroke).toHaveCSS('animation-name', 'wave-invitation')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await icon.hover()
  await expect(stroke).toHaveCSS('animation-name', 'none')
})

test('finger-down steers and a drag crosses two lanes @touch', async ({
  page,
}) => {
  await page.goto('/work/waveboard')
  await page.getByRole('button', { name: 'Ride the waves' }).tap()
  const sea = page.locator('.crest-water')
  await expect(page.locator('.sea-hit').first()).toHaveAttribute(
    'aria-disabled',
    'false'
  )
  const box = (await sea.boundingBox())!
  const lane = (frac: number) => ({
    x: box.x + box.width / 2,
    y: box.y + box.height * frac,
  })
  const pressed = page.locator('.sea-hit[aria-pressed="true"]')
  const touch = await finger(page, lane(0.9))
  await expect(pressed).toHaveAccessibleName('Ride the low wave')
  await touch.move(lane(0.5))
  await expect(pressed).toHaveAccessibleName('Ride the middle wave')
  await touch.move(lane(0.1))
  await expect(pressed).toHaveAccessibleName('Ride the high wave')
  await touch.up()
})

test('after a mouse press the arrow keys still steer', async ({ page }) => {
  await page.goto('/work/waveboard')
  await page.getByRole('button', { name: 'Ride the waves' }).click()
  await expect(page.getByRole('group', { name: 'Steer' })).toBeVisible()
  await page.getByRole('button', { name: 'Ride the low wave' }).click()
  await page.keyboard.press('ArrowUp')
  await expect(
    page.locator('.sea-hit[aria-pressed="true"]')
  ).toHaveAccessibleName('Ride the middle wave')
})

test('a tapped lane leaves no focus box @touch', async ({ page }) => {
  await page.goto('/work/waveboard')
  await page.getByRole('button', { name: 'Ride the waves' }).tap()
  await expect(page.locator('.sea-hit').first()).toHaveAttribute(
    'aria-disabled',
    'false'
  )
  await page.getByRole('button', { name: 'Ride the low wave' }).tap()
  await expect(page.locator('.sea-hit:focus-visible')).toHaveCount(0)
  expect(
    await page.evaluate(() =>
      document.activeElement?.classList.contains('sea-hit')
    )
  ).toBe(false)
})

test('keyboard focus on a lane keeps its outline', async ({ page }) => {
  await page.goto('/work/waveboard')
  await page.getByRole('button', { name: 'Ride the waves' }).click()
  await expect(page.getByRole('group', { name: 'Steer' })).toBeVisible()
  for (let i = 0; i < 8; i++) {
    if (
      await page.evaluate(() =>
        document.activeElement?.classList.contains('sea-hit')
      )
    )
      break
    await page.keyboard.press('Tab')
  }
  await expect(page.locator('.sea-hit:focus-visible')).toHaveCount(1)
})

test('a held lane is highlighted @touch', async ({ page }) => {
  await page.goto('/work/waveboard')
  await page.getByRole('button', { name: 'Ride the waves' }).tap()
  await expect(page.locator('.sea-hit').first()).toHaveAttribute(
    'aria-disabled',
    'false'
  )
  const box = (await page.locator('.crest-water').boundingBox())!
  const touch = await finger(page, {
    x: box.x + box.width / 2,
    y: box.y + box.height * 0.9,
  })
  const low = page.getByRole('button', { name: 'Ride the low wave' })
  await expect(low).toHaveAttribute('data-held')
  await touch.up()
  await expect(low).not.toHaveAttribute('data-held', { timeout: 1000 })
})

test('wave cues match the pointer @touch', async ({ page }) => {
  await page.goto('/work/waveboard')
  const coarse = await page.evaluate(
    () => matchMedia('(pointer: coarse)').matches
  )
  await page.getByRole('button', { name: 'Ride the waves' }).click()
  const steer = page.getByRole('group', { name: 'Steer' })
  const high = page.getByRole('button', { name: 'Ride the high wave' })
  const low = page.getByRole('button', { name: 'Ride the low wave' })
  if (coarse) {
    await expect(high).toHaveAttribute('data-cue')
    await expect(steer).toHaveCount(0)
    // The tap mark's pulse reads a variable that must reach it without the hidden arrow cues.
    await expect(page.locator('.wave-tap')).toBeAttached()
    await expect
      .poll(() =>
        page
          .locator('.wave-tap')
          .evaluate((el) => getComputedStyle(el).animationName)
      )
      .toBe('wave-tap-pulse')
    // Poll faster than the 750 ms cue window so default backoff cannot skip the down cue.
    await expect
      .poll(() => low.getAttribute('data-cue'), { intervals: [100] })
      .not.toBeNull()
    return
  }
  await expect(steer).toBeVisible()
  await low.dispatchEvent('pointerdown', {
    pointerType: 'touch',
    isPrimary: true,
    button: 0,
    clientX: 10,
    clientY: 10,
  })
  await page.getByRole('button', { name: 'Back to board' }).click()
  await page.getByRole('button', { name: 'Ride the waves' }).click()
  await expect(high).toHaveAttribute('data-cue')
  await expect(steer).toHaveCount(0)
})
