import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { SiteProvider } from './site-context'
import { AppRoutes } from './AppRoutes'

function page(path: string) {
  return render(
    <SiteProvider asOf="2026-12-06">
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </SiteProvider>
  )
}
test('opening a project from home updates the screen and document title', () => {
  page('/')
  fireEvent.click(screen.getByRole('link', { name: 'Open kbui' }))
  expect(screen.getByRole('region', { name: 'kbui' })).not.toHaveAttribute(
    'inert'
  )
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
