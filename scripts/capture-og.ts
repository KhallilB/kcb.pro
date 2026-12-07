import { chromium } from '@playwright/test'

const url = process.argv[2] ?? 'http://127.0.0.1:4173/'
const out = process.argv[3] ?? 'public/og.png'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    reducedMotion: 'reduce',
    deviceScaleFactor: 1,
  })
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() => {
    const face = document.querySelector<HTMLElement>(
      '[data-live] [data-part="face"]'
    )
    return (
      face?.style.opacity === '1' &&
      !document.querySelector('[data-link][data-on]')
    )
  })
  await page.screenshot({ path: out })
} finally {
  await browser.close()
}
