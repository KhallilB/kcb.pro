import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { SiteProvider } from './site-context'
import type { Catalog } from '../portfolio/domain/types'
import { withProjectFields } from '../portfolio/domain/fixtures'
import { AppRoutes } from './AppRoutes'

function page(path: string, catalog?: Catalog) {
  return render(
    <SiteProvider catalog={catalog}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </SiteProvider>
  )
}
test('opening a project from home updates the screen and document title', async () => {
  page('/')
  fireEvent.click(screen.getByRole('link', { name: 'Open kbui' }))
  expect(
    await screen.findByRole('region', { name: 'kbui' })
  ).not.toHaveAttribute('inert')
  expect(document.title).toBe('kbui · Khallil Bailey')
})
test.each(['/studies', '/work/nope', '/work/gallery'])(
  '%s has no portfolio entry',
  (path) => {
    page(path)
    expect(
      screen.getByRole('heading', { name: 'There’s nothing at this address.' })
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /work/i })).toHaveAttribute(
      'href',
      '/'
    )
  }
)

test('a published study uses its supplied catalog for the browser title', () => {
  page('/studies/s0', withProjectFields(['ultra', 'verm'], ['ultra', 'verm']))
  expect(document.title).toBe('Study one · Khallil Bailey')
})
