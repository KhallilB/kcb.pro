import { expect, test } from './fixtures'
import { onScreen } from './viewport'

const LINKS = ['Email', 'GitHub', 'LinkedIn', 'Résumé']
test('home shows the name, one line and four link icons', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Khallil Bailey'
  )
  const nav = page.getByRole('navigation', { name: 'Contact' })
  await expect(nav.getByRole('link')).toHaveCount(4)
  for (const name of LINKS)
    await expect(nav.getByRole('link', { name })).toBeVisible()
})
test('pointing at a link icon shows its name and nothing else lights', async ({
  page,
}) => {
  await page.goto('/')
  await page.waitForTimeout(4000) // past the roll call
  await page.getByRole('link', { name: 'GitHub' }).hover()
  await expect(page.locator('[data-link="github"]')).toHaveAttribute(
    'data-on',
    ''
  )
  await expect(page.locator('[data-link][data-on]')).toHaveCount(1)
  await expect(page.locator('[data-link="github"] text')).toHaveCSS(
    'opacity',
    '1'
  )
})
test('pointing at a colour makes it take room', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(1500)
  const d = () =>
    page.locator('[data-field="waveboard"] path').getAttribute('d')
  const before = await d()
  await page.mouse.move(80, 100)
  await page.waitForTimeout(800)
  expect(await d()).not.toBe(before)
})
test('clicking a colour opens that project and Back returns', async ({
  page,
}) => {
  await page.goto('/')
  await expect
    .poll(() =>
      page.evaluate(() =>
        document
          .elementFromPoint(80, 100)
          ?.closest('[data-field]')
          ?.getAttribute('data-field')
      )
    )
    .toBe('waveboard')
  await page.mouse.click(80, 100)
  await expect(page).toHaveURL(/\/work\/waveboard$/)
  await expect(page.getByRole('region', { name: 'Waveboard' })).toBeVisible()
  // The seam is carried off with the disc, not faded out.
  const seams = page.locator('[data-part="seams"]')
  await expect.poll(() => onScreen(seams)).toBe(false)
  await expect(seams).toHaveCSS('opacity', '1')
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('link', { name: 'Email' })).toBeVisible()
})
test('keyboard only: Tab to a field, Enter, Escape', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Open kbui').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('link', { name: 'Back to home' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByLabel('Open kbui')).toBeFocused()
})
test('a dotted seam separates the projects and the focused field gets a solid edge', async ({
  page,
}) => {
  await page.goto('/')
  const seams = page.locator('[data-part="seams"]')
  await expect(seams).toHaveAttribute('d', /^M/)
  await expect(seams).toHaveCSS('stroke-dasharray', '2px, 12px')
  await expect(seams).toHaveCSS('opacity', '1')
  const focused = page.locator('[data-field]:focus-visible path')
  for (let i = 0; i < 10 && (await focused.count()) === 0; i++)
    await page.keyboard.press('Tab')
  await expect(focused).toHaveCSS('stroke-dasharray', 'none')
  await expect(focused).toHaveCSS('stroke-width', '8px')
})
test('the + opens the bio in place and the same control closes it', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'More about me' }).click()
  await expect(page).toHaveURL(/\/about$/)
  await expect(page.getByRole('region', { name: 'About me' })).toContainText(
    'I grew up in Jamaica'
  )
  await expect(page.getByLabel('Open kbui')).toBeAttached() // the projects are still there
  await page.getByRole('link', { name: 'Less about me' }).click()
  await expect(page).toHaveURL(/\/$/)
})
for (const size of [
  { width: 375, height: 812 },
  { width: 320, height: 640 },
  { width: 1280, height: 800 },
])
  test(`Review 4: at ${size.width}px the whole bio can be read and the links stay clear of it`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    await page.goto('/about')
    await page.waitForTimeout(1500)
    const bio = page.getByRole('region', { name: 'About me' })
    await bio.evaluate((e) => {
      e.scrollTop = e.scrollHeight
    })
    await expect(bio.locator('p').last()).toBeInViewport({ ratio: 1 })
    await expect(
      page.getByRole('link', { name: 'Less about me' })
    ).toBeInViewport()
    const bottom =
      (await bio.boundingBox())!.y + (await bio.boundingBox())!.height
    for (const name of LINKS) {
      const moon = (await page
        .locator(`[aria-label="${name}"] [data-part="glyph"]`)
        .boundingBox())!
      expect(moon.y).toBeGreaterThanOrEqual(bottom)
      expect(moon.y + moon.height).toBeLessThanOrEqual(size.height)
    }
  })
for (const size of [
  { width: 320, height: 640 },
  { width: 375, height: 812 },
  { width: 1280, height: 800 },
])
  test(`nothing scrolls sideways and every link is on screen at ${size.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    await page.goto('/')
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    ).toBe(true)
    for (const name of LINKS)
      await expect
        .poll(() =>
          onScreen(page.locator(`[aria-label="${name}"] [data-part="glyph"]`))
        )
        .toBe(true)
  })
test.describe('on a phone', () => {
  test.use({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    // Firefox has no mobile emulation.
    isMobile: async ({ browserName }, provide) =>
      provide(browserName !== 'firefox'),
  })
  test('phone link targets are at least 44 px across', async ({ page }) => {
    await page.goto('/')
    await page.waitForTimeout(1000)
    for (const name of LINKS)
      expect(
        await page
          .locator(`[aria-label="${name}"] [data-part="hit"]`)
          .evaluate((e) => parseFloat(getComputedStyle(e).strokeWidth))
      ).toBeGreaterThanOrEqual(44)
  })
})
test('the phone project stage fits the screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/work/kbui')
  await expect(page.getByRole('region', { name: 'kbui' })).toBeInViewport({
    ratio: 1,
  })
})
test.describe('with JavaScript off', () => {
  test.use({ javaScriptEnabled: false })
  test('home still links to all projects and a project page reads on its own', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(page.getByLabel('Open Showcast')).toHaveAttribute('href', '/work/showcast')
    await expect(page.getByLabel('Open Waveboard')).toHaveAttribute(
      'href',
      '/work/waveboard'
    )
    await expect(page.locator('[data-part="seams"]')).toHaveCSS(
      'stroke-dasharray',
      '2px, 12px'
    )
    await expect(page.getByRole('link', { name: 'Email' })).toHaveAttribute(
      'href',
      'mailto:hi@kcb.pro'
    )
    await page.goto('/work/waveboard')
    await expect(
      page.getByText(
        'A local board for what’s ready to start and what’s blocked.'
      )
    ).toBeVisible()
    await page.goto('/about')
    await expect(
      page.getByText('When I’m away from the keyboard', { exact: false })
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Résumé' }).last()
    ).toBeVisible()
  })
})
test('reduced motion lands on the end state', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/work/kbui')
  await expect(page.getByRole('region', { name: 'kbui' })).toBeVisible()
})
test('unknown and retired paths are 404', async ({ page }) => {
  for (const p of ['/work/nope', '/studies/terminal-speed'])
    expect((await page.goto(p))?.status()).toBe(404)
})
test('the share image is 1200×630 and named in the home HTML', async ({
  request,
}) => {
  const image = await request.get('/og.png')
  expect(image.ok()).toBe(true)
  const png = await image.body()
  expect(png.toString('ascii', 12, 16)).toBe('IHDR')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
  expect(await (await request.get('/')).text()).toContain(
    'property="og:image" content="https://kcb.pro/og.png"'
  )
})

test('retired work links keep their Pages redirect destinations', async ({
  request,
}) => {
  for (const [from, to] of [
    ['/work', '/'],
    ['/work/gallery/', '/'],
    ['/work/bezl', '/work/waveboard'],
  ]) {
    const response = await request.get(from, { maxRedirects: 0 })
    expect(response.status()).toBe(302)
    expect(response.headers().location).toBe(to)
  }
})

test.describe('before the app script runs', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install()
    await page.route('**/assets/*.js', (route) => route.abort())
  })
  const plainBack = { name: 'Back', exact: true }
  test('a project page holds its colour, then falls back if the script never arrives', async ({
    page,
  }) => {
    await page.goto('/work/waveboard')
    await expect(page.locator('[data-part="root"]')).toHaveCSS(
      'background-color',
      'rgb(31, 45, 203)'
    )
    await expect(page.getByRole('link', plainBack)).toBeHidden()
    await expect(page.getByRole('region', { name: 'Waveboard' })).toBeHidden()
    await page.clock.fastForward(5000)
    await expect(page.getByRole('link', plainBack)).toBeVisible()
    await expect(page.getByRole('region', { name: 'Waveboard' })).toBeVisible()
  })
  test('the bio page keeps the disc and colours, without the plain text', async ({
    page,
  }) => {
    await page.goto('/about')
    await expect(page.getByLabel('Open Waveboard')).toBeVisible()
    await expect(page.getByRole('link', plainBack)).toBeHidden()
    await expect(page.getByRole('heading', { level: 1 })).toBeHidden()
    await page.clock.fastForward(5000)
    await expect(page.getByRole('link', plainBack)).toBeVisible()
  })
})

test('Cloudflare is told not to rewrite email links in the app', async ({
  request,
}) => {
  const html = await (await request.get('/')).text()
  expect(html).toMatch(/<!--email_off-->\s*<div id="root">/)
  expect(html).toMatch(/<\/div>\s*<!--\/email_off-->/)
})

test('the moons replace the phase and Back leaves the project', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByLabel('Open Waveboard').focus()
  await page.keyboard.press('Enter')
  const views = page.getByRole('navigation', { name: 'Waveboard views' })
  await expect(page.getByRole('link', { name: 'Back to home' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(views.getByRole('link', { name: 'Watch' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(views.getByRole('link', { name: 'Look' })).toBeFocused()
  await page.keyboard.press('Tab')
  const read = views.getByRole('link', { name: 'Read' })
  await expect(read).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/work\/waveboard\/read$/)
  await expect(read).toBeFocused()
  await expect(page.getByRole('heading', { name: 'In practice' })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
})

test('Waveboard opens a muted theater and pauses playback on exit', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const media: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('waveboard-walkthrough.'))
      media.push(request.url())
  })
  await page.goto('/')
  await expect(page.locator('[data-live]')).toBeAttached()
  // Linux WebKit fetches a preload="none" video's first source at load.
  if (browserName !== 'webkit' || process.platform !== 'linux')
    expect(media).toEqual([])
  await page.getByLabel('Open Waveboard').focus()
  await page.keyboard.press('Enter')
  const video = page.locator('[data-stage="waveboard"] video')
  const watch = page.getByRole('link', { name: 'Watch', exact: true })
  await expect(video).toHaveJSProperty('paused', false)
  await expect
    .poll(() => video.evaluate((v) => (v as HTMLVideoElement).currentTime))
    .toBeGreaterThan(0)
  await expect(video).toHaveJSProperty('muted', true)
  expect(media.length).toBeGreaterThan(0)
  const box = (await video.boundingBox())!
  expect(box.width).toBeGreaterThan(1000)
  expect(box.width / box.height).toBeCloseTo(16 / 9, 1)
  await watch.click()
  await expect(video).toHaveJSProperty('paused', true)
  await watch.click()
  await expect(video).toHaveJSProperty('paused', false)
  await page.getByRole('link', { name: 'Read', exact: true }).click()
  await expect(video).toHaveJSProperty('paused', true)
  await watch.click()
  await expect(video).toHaveJSProperty('paused', false)
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  await expect(video).toHaveJSProperty('paused', true)
})

test('the phone theater uses the available width and respects reduced motion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/work/waveboard/watch')
  await expect(page).toHaveURL(/\/work\/waveboard$/)
  const video = page.locator('[data-stage="waveboard"] video')
  await expect(video).toBeVisible()
  await expect(video).toHaveJSProperty('paused', true)
  await expect(video).toHaveJSProperty('readyState', 0)
  expect((await video.boundingBox())!.width).toBeGreaterThan(350)
  await page.getByRole('link', { name: 'Watch', exact: true }).click()
  await expect(video).toHaveJSProperty('paused', false)
  await page.keyboard.press('Escape')
  await expect(video).toHaveJSProperty('paused', true)
})

test('a phase a project lacks and the default phase suffix are 404', async ({
  request,
}) => {
  for (const path of ['/work/kbui/watch', '/work/waveboard/try']) {
    expect((await request.get(path)).status()).toBe(404)
  }
})

test('Watch opens its screenshot theater and resumes from Look', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/work/waveboard')
  await expect(page.locator('[data-stage="waveboard"] video')).toHaveJSProperty('paused', false)
  await page
    .getByRole('link', { name: 'Look', exact: true })
    .click({ timeout: 3000 })
  await expect(page).toHaveURL(/\/work\/waveboard\/look$/)
  await expect(page.locator('[data-stage="waveboard"] video')).toHaveJSProperty('paused', true)
  const stage = page.getByRole('region', { name: 'Waveboard', exact: true })
  const picks = stage.getByRole('button', { name: /Show screenshot/ })
  await expect(picks).toHaveCount(3)
  await picks.nth(1).press('Enter')
  const shot = stage.locator('figure[data-current="true"]')
  await expect(shot.getByRole('img')).toHaveAttribute(
    'src',
    '/media/waveboard-review-workbench.png'
  )
  await expect(stage.getByRole('link', { name: /Full size/ })).toHaveAttribute(
    'href',
    '/media/waveboard-review-workbench.png'
  )
  expect((await stage.boundingBox())!.width).toBeGreaterThan(900)
  await page.getByRole('link', { name: 'Watch', exact: true }).click()
  await expect(page.locator('[data-stage="waveboard"] video')).toHaveJSProperty('paused', false)
})

test('all three thumbnails fit at 320px without scrolling the strip', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/work/kbui/look')
  await page.getByRole('button', { name: 'Show thumbnails' }).click()
  const strip = page
    .getByRole('group', { name: 'Choose a screenshot' })
    .locator('[data-part="thumbnails"]')
  await expect(strip).toBeVisible()
  expect(await strip.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
})

test('the gallery fits the selected screenshot when its proportions change', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/work/kbui/look')
  await page.getByRole('button', { name: /Show screenshot 3/ }).click()
  const image = page.locator(
    '[data-stage="kbui"] figure[data-current="true"] img'
  )
  await image.evaluate((img: HTMLImageElement) => img.decode())
  await expect
    .poll(() =>
      image.evaluate((img: HTMLImageElement) => {
        const box = img.getBoundingClientRect()
        return Math.abs(
          box.height - (box.width * img.naturalHeight) / img.naturalWidth
        )
      })
    )
    .toBeLessThan(4)
})

test('kbui shots step and wrap', async ({ page }) => {
  await page.goto('/work/kbui/look')
  const image = page
    .locator('[data-stage="kbui"] figure[data-current="true"]')
    .getByRole('img')
  await expect(image).toHaveAttribute('src', '/media/kbui-overview.webp')
  await page.getByRole('button', { name: 'Previous shot' }).click()
  await expect(image).toHaveAttribute('src', '/media/kbui-example.webp')
  await page.getByRole('button', { name: 'Next shot' }).click()
  await expect(image).toHaveAttribute('src', '/media/kbui-overview.webp')
})

for (const size of [
  { width: 375, height: 812 },
  { width: 320, height: 568 },
])
  test(`Read fits above the moons at ${size.width} × ${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/work/waveboard')
    await page.getByRole('link', { name: 'Read', exact: true }).click()
    const stage = page.getByRole('region', { name: 'Waveboard', exact: true })
    const box = (await stage.locator('[data-part="window"]').boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(size.width)
    expect(box.height).toBeGreaterThan(box.width * 0.625)
    const full = (await stage.boundingBox())!
    expect(full.y).toBeGreaterThanOrEqual(11.9)
    const moons = await page
      .locator('[data-moon] [data-part="ring"]')
      .evaluateAll((rings) =>
        rings.map((ring) => ring.getBoundingClientRect().top)
      )
    expect(Math.min(...moons) - full.y - full.height).toBeGreaterThanOrEqual(
      17.9
    )
    await expect(stage.locator('[data-layer="read"]')).toHaveCSS(
      'clip-path',
      'none'
    )
  })

test.describe('phase pages without JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('Watch has native controls and links and Look has all three shots', async ({
    page,
  }) => {
    await page.goto('/work/waveboard/watch')
    await expect(page.locator('[data-stage="waveboard"] video[controls]')).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Watch', exact: true })
    ).toHaveAttribute('href', '/work/waveboard')
    await expect(
      page.getByRole('link', { name: 'Read', exact: true })
    ).toHaveAttribute('href', '/work/waveboard/read')
    await page.goto('/work/kbui/look')
    const images = page.getByRole('img')
    await expect(images).toHaveCount(3)
    for (const image of await images.all()) await expect(image).toBeVisible()
  })
})

test('Watch holds the field colour before hydration', async ({ page }) => {
  await page.clock.install()
  await page.route('**/assets/*.js', (route) => route.abort())
  await page.goto('/work/waveboard/watch')
  await expect(page.locator('[data-part="root"]')).toHaveCSS(
    'background-color',
    'rgb(31, 45, 203)'
  )
  await expect(page.locator('[data-stage="waveboard"] video')).toBeHidden()
})

for (const variant of ['desktop', '@touch']) {
  test(`Showcast plays each captioned demo in its original orientation ${variant}`, async ({ page }) => {
    await page.goto('/work/showcast')
    const stage = page.getByRole('region', { name: 'Showcast', exact: true })
    const player = stage.locator('video')
    if (variant === '@touch') await stage.getByRole('button', { name: 'Show thumbnails' }).click()
    for (const [name, portrait] of [
      ['Pulse API Monitor', false],
      ['Plot Room Planner', false],
      ['Trek Trail Guide', true],
    ] as const) {
      await stage.getByRole('link', { name }).click()
      await expect.poll(() => player.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0)
      expect(await player.evaluate((v: HTMLVideoElement) => v.videoHeight > v.videoWidth)).toBe(portrait)
      await player.evaluate((v: HTMLVideoElement) => { v.textTracks[0].mode = 'hidden' })
      await expect.poll(() => player.evaluate((v: HTMLVideoElement) => v.textTracks[0].cues?.length ?? 0)).toBeGreaterThan(0)
    }
  })
}

test('both theaters keep paging below the media with the fullscreen strip folded', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [url, noun] of [['/work/showcast', 'demo'], ['/work/kbui/look', 'shot']]) {
    await page.goto(url)
    const theater = page.locator('[data-layer]:not([inert]) .media-theater:visible')
    const expand = theater.getByRole('button', { name: 'Expand theater' })
    test.skip(!await page.evaluate(() => document.fullscreenEnabled), 'Fullscreen API is unavailable')
    await expand.click()
    const thumbs = theater.locator('[data-part="thumbnails"]')
    await expect(thumbs).toBeHidden()
    await theater.getByRole('button', { name: 'Next ' + noun }).click()
    await expect(theater.getByRole('status')).toContainText('2 / 3')
    await theater.getByRole('button', { name: 'Show thumbnails' }).click()
    await expect(thumbs.locator('[aria-current=true]')).toBeVisible()
    const media = theater.locator(noun === 'demo' ? 'video' : 'figure[data-current=true] > img')
    const frame = (await media.boundingBox())!
    const bar = (await theater.locator('[data-part="filmstrip"]').boundingBox())!
    expect(frame.y + frame.height).toBeLessThanOrEqual(bar.y + 1)
    await theater.getByRole('button', { name: 'Exit theater' }).click()
    await expect(page).toHaveURL(new RegExp(url + '$'))
  }
})
