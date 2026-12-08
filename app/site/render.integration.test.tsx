import { withProjectFields } from '../portfolio/domain/fixtures'
import { renderPage } from '../entry-server'
import { profile } from '../portfolio/content'
test('home HTML is complete without scripts', () => {
  const { html } = renderPage('/')
  expect(html).toContain('Khallil Bailey')
  expect(html).toContain('href="/work/waveboard"')
  expect(html).toMatch(
    /href="mailto:hi@kcb\.pro"[^>]*aria-label="Email"|aria-label="Email"[^>]*href="mailto:hi@kcb\.pro"/
  )
  expect(html).toContain('<title>GitHub</title>')
  expect(html).toMatch(/viewBox="-1 -1 2 2"/)
  expect(html).not.toMatch(/20\d\d–/)
})
test('a project path HTML carries its stage and a way back', () => {
  const { html } = renderPage('/work/kbui')
  expect(html).toContain('A React library for forms, tables, and dialogs.')
  expect(html).toContain('href="https://kbui.kcb.pro/playground/#playground"')
  expect(html).toMatch(/href="\/"[^>]*>Back/)
})
test('the about path HTML carries every bio paragraph, the links as words, and a way back', () => {
  const { html } = renderPage('/about')
  for (const para of profile.bio) expect(html).toContain(para)
  for (const word of ['Email', 'GitHub', 'LinkedIn', 'Résumé'])
    expect(html).toMatch(new RegExp(`>${word}</a>`))
  expect(html).toMatch(/href="\/"[^>]*>Back/)
})
it('renders the not-found page with a 404 status', () => {
  const page = renderPage('/missing')
  expect(page.status).toBe(404)
  expect(page.html).toContain('There’s nothing at this address.')
})

test('an injected Studies catalog supplies both the HTML and its metadata', () => {
  const catalog = withProjectFields(['ultra', 'verm'], ['ultra', 'verm'])
  const page = renderPage('/studies/s0', catalog)
  expect(page.status).toBe(200)
  expect(page.title).toBe('Study one · Khallil Bailey')
  expect(page.description).toBe(catalog.studies[0].question)
  expect(page.html).toContain('data-stage="s0"')
})
