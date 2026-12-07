import { expect, test } from 'vitest'
import { vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { profile } from '@app/portfolio/content'
import { contactLinks, type Side } from '@app/eclipse/fields'
import { rimLayout, rimArc } from '@app/eclipse/geometry'
import { Disc } from './Disc'
const links = contactLinks(profile)
const p = {
  name: 'Khallil Bailey',
  line: profile.headline,
  bio: profile.bio,
  links,
  side: 'work' as const,
  inert: false,
  bioOpen: false,
  bioHref: '/about',
  sideHref: (s: Side) => (s === 'work' ? '/' : '/studies'),
  onLight: () => {},
}
test('the disc holds the name, one line and a way to the bio, and no other words', () => {
  render(
    <MemoryRouter>
      <Disc {...p} sides={['work']} />
    </MemoryRouter>
  )
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    'Khallil Bailey'
  )
  expect(screen.getByText(profile.headline)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'More about me' })).toHaveAttribute(
    'href',
    '/about'
  )
  expect(screen.getByRole('link', { name: 'More about me' })).toHaveAttribute(
    'aria-expanded',
    'false'
  )
  expect(screen.getByRole('link', { name: 'More about me' })).toHaveAttribute(
    'tabindex',
    '0'
  )
  expect(screen.queryByRole('group', { name: 'Side' })).toBeNull()
  expect(screen.queryByText(/20\d\d/)).toBeNull() // no timeline
})
test('four links, named for assistive technology, drawn as icons', () => {
  const { container } = render(
    <MemoryRouter>
      <Disc {...p} sides={['work']} />
    </MemoryRouter>
  )
  const nav = within(screen.getByRole('navigation', { name: 'Contact' }))
  expect(
    nav
      .getAllByRole('link')
      .map((a) => [a.getAttribute('aria-label'), a.getAttribute('href')])
  ).toEqual(links.map((l) => [l.label, l.href]))
  expect(container.querySelectorAll('[data-link] [data-icon]')).toHaveLength(4)
  expect(container.querySelector('[data-link="github"] text')).toHaveAttribute(
    'aria-hidden',
    'true'
  )
  const m = rimLayout(0.15, [0, 0, 0, 0], [0, 0, 0, 0])[0]
  expect(
    container
      .querySelector('[data-link="email"] [data-part="moon"]')
      ?.getAttribute('d')
  ).toBe(rimArc(0.86, m.c0, m.c1))
})
test('each prerendered moon has a nonzero arc for its round hit stroke', () => {
  const { container } = render(
    <MemoryRouter>
      <Disc {...p} sides={['work']} />
    </MemoryRouter>
  )
  for (const path of container.querySelectorAll('[data-part="hit"]')) {
    const arc = path.getAttribute('d')!
    const start = arc.slice(1, arc.indexOf('A'))
    const end = arc.slice(arc.lastIndexOf(' ') + 1)
    expect(start).not.toBe(end)
  }
})
test('pointing at or focusing a link lights it; blur clears', () => {
  const onLight = vi.fn()
  render(
    <MemoryRouter>
      <Disc {...p} sides={['work']} onLight={onLight} />
    </MemoryRouter>
  )
  const gh = screen.getByRole('link', { name: 'GitHub' })
  fireEvent.pointerEnter(gh)
  fireEvent.focus(gh)
  fireEvent.blur(gh)
  expect(onLight.mock.calls).toEqual([[1], [1], [null]])
})
test('with the bio open the toggle says so and points home', () => {
  render(
    <MemoryRouter>
      <Disc {...p} sides={['work']} bioOpen bioHref="/" />
    </MemoryRouter>
  )
  const t = screen.getByRole('link', { name: 'Less about me' })
  expect(t).toHaveAttribute('aria-expanded', 'true')
  expect(t).toHaveAttribute('href', '/')
})
test('the side switch appears only with two sides', () => {
  render(
    <MemoryRouter>
      <Disc {...p} sides={['work', 'studies']} />
    </MemoryRouter>
  )
  expect(
    within(screen.getByRole('group', { name: 'Side' })).getByRole('link', {
      name: 'Work',
    })
  ).toHaveAttribute('aria-current', 'page')
})
