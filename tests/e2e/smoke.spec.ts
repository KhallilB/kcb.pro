import { expect, test } from '@playwright/test'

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
  await expect(seams).not.toBeInViewport()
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
      await expect(
        page.locator(`[aria-label="${name}"] [data-part="glyph"]`)
      ).toBeInViewport()
  })
test('phone link targets are at least 44 px across', async ({ browser }) => {
  const page = await (
    await browser.newContext({
      viewport: { width: 375, height: 812 },
      hasTouch: true,
      isMobile: true,
    })
  ).newPage()
  await page.goto('/')
  await page.waitForTimeout(1000)
  for (const name of LINKS)
    expect(
      await page
        .locator(`[aria-label="${name}"] [data-part="hit"]`)
        .evaluate((e) => parseFloat(getComputedStyle(e).strokeWidth))
    ).toBeGreaterThanOrEqual(44)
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
  test('home still links to both projects and a project page reads on its own', async ({
    page,
  }) => {
    await page.goto('/')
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
  await expect(views.getByRole('link', { name: 'Try' })).toBeFocused()
  await page.keyboard.press('Tab')
  const watch = views.getByRole('link', { name: 'Watch' })
  await expect(watch).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/work\/waveboard\/watch$/)
  await expect(watch).toBeFocused()
  await expect(
    page.getByRole('button', { name: 'Play the Waveboard walkthrough' })
  ).toBeVisible()
  await views.getByRole('link', { name: 'Read' }).click()
  await expect(page.getByRole('heading', { name: 'The problem' })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
})

test('Watch fetches video only after play and pauses on every exit', async ({
  page,
}) => {
  const requests: string[] = []
  page.on('request', (request) => {
    if (/waveboard-walkthrough\.(webm|mp4)/.test(request.url()))
      requests.push(request.url())
  })
  await page.goto('/')
  await page.getByLabel('Open Waveboard').focus()
  await page.keyboard.press('Enter')
  const watch = page.getByRole('link', { name: 'Watch', exact: true })
  await watch.click()
  const video = page.locator('[data-stage="waveboard"] video')
  await expect(
    page.getByRole('button', { name: 'Play the Waveboard walkthrough' })
  ).toBeVisible()
  await expect(video).toHaveJSProperty('readyState', 0)
  expect(requests).toEqual([])
  await page
    .getByRole('button', { name: 'Play the Waveboard walkthrough' })
    .click()
  await expect.poll(() => requests.length).toBeGreaterThan(0)
  await expect(video).toHaveJSProperty('paused', false)
  await page.getByRole('link', { name: 'Read', exact: true }).click()
  await expect(video).toHaveJSProperty('paused', true)
  await watch.click()
  await watch.click()
  await expect(video).toHaveJSProperty('paused', false)
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  await expect(video).toHaveJSProperty('paused', true)
  await page.getByLabel('Open Waveboard').focus()
  await page.keyboard.press('Enter')
  await watch.click()
  await watch.click()
  await expect(video).toHaveJSProperty('paused', false)
  await page.keyboard.press('Escape')
  await expect(video).toHaveJSProperty('paused', true)
})

test('direct Watch loads no video until the current moon starts playback', async ({
  page,
}) => {
  const requests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/waveboard-walkthrough.'))
      requests.push(request.url())
  })
  await page.goto('/work/waveboard/watch')
  const video = page.locator('[data-stage="waveboard"] video')
  const watch = page.getByRole('link', { name: 'Watch', exact: true })
  await expect(watch).toHaveAttribute('aria-current', 'page')
  await expect(video).toHaveJSProperty('readyState', 0)
  expect(requests).toEqual([])
  await watch.click()
  await expect.poll(() => requests.length).toBeGreaterThan(0)
  await expect(video).toHaveJSProperty('paused', false)
  await watch.click()
  await expect(video).toHaveJSProperty('paused', true)
  await expect(page).toHaveURL(/\/work\/waveboard\/watch$/)
})

test('a phase a project lacks and the default phase suffix are 404', async ({
  request,
}) => {
  for (const path of ['/work/kbui/watch', '/work/waveboard/try']) {
    expect((await request.get(path)).status()).toBe(404)
  }
})

test('kbui shots step and wrap', async ({ page }) => {
  await page.goto('/work/kbui/look')
  const image = page
    .locator('[data-phase="look"] figure[data-current="true"]')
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
    await expect(page.locator('video[controls]')).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Try', exact: true })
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
  await expect(page.locator('video')).toBeHidden()
})
