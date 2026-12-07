import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import { fieldsFor } from '@app/eclipse/fields'
import { content } from '@app/portfolio/content'
import { Stage } from './Stage'
import { BackButton } from './BackButton'

const [wave, kbui] = fieldsFor(content, 'work')

test('a stage shows the demo window, name, one line and project links', () => {
  render(
    <MemoryRouter>
      <Stage field={kbui} open />
    </MemoryRouter>
  )
  const stage = screen.getByRole('region', { name: 'kbui' })
  expect(
    within(stage).getByText('A React library for forms, tables, and dialogs.')
  ).toBeVisible()
  expect(
    within(stage)
      .getAllByRole('link')
      .map((a) => a.textContent)
  ).toEqual(['Playground', 'Package', 'Source'])
  expect(stage.querySelector('[data-part="window"]')).toBeInTheDocument()
  expect(stage.querySelector('h2 [data-icon] circle')).toHaveAttribute(
    'cx',
    '390'
  )
})

test('kbui loads its live playground once open and preserves it across phase changes', () => {
  const { rerender } = render(<Stage field={kbui} open={false} phase="look" />)
  expect(screen.queryByTitle('kbui playground')).toBeNull()
  rerender(<Stage field={kbui} open phase="look" />)
  expect(screen.getByTitle('kbui playground').closest('[inert]')).not.toBeNull()
  rerender(<Stage field={kbui} open phase="try" />)
  const frame = screen.getByTitle('kbui playground')
  expect(frame).toHaveAttribute(
    'src',
    'https://kbui.kcb.pro/playground/?embed=compact'
  )
  expect(screen.getByRole('link', { name: 'Playground' })).toHaveAttribute(
    'href',
    'https://kbui.kcb.pro/playground/#playground'
  )
  rerender(<Stage field={kbui} open phase="read" />)
  expect(frame.closest('[inert]')).not.toBeNull()
  rerender(<Stage field={kbui} open phase="try" />)
  expect(screen.getByTitle('kbui playground')).toBe(frame)
})

test('a closed stage is inert and hidden from assistive technology', () => {
  const { container } = render(
    <MemoryRouter>
      <Stage field={wave} open={false} />
    </MemoryRouter>
  )
  expect(container.querySelector('[data-stage="waveboard"]')).toHaveAttribute(
    'inert'
  )
  expect(screen.queryByRole('region', { name: wave.name })).toBeNull()
})

test('Back links to the side home and is removed from tab order when inactive', () => {
  const { rerender, container } = render(
    <MemoryRouter>
      <BackButton to="/studies" />
    </MemoryRouter>
  )
  expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute(
    'href',
    '/studies'
  )
  rerender(
    <MemoryRouter>
      <BackButton to="/" active={false} />
    </MemoryRouter>
  )
  expect(screen.queryByRole('link')).toBeNull()
  expect(container.querySelector('[data-part="back"]')).toHaveAttribute(
    'tabindex',
    '-1'
  )
})

test('Waveboard keeps one window with only its requested phase interactive', () => {
  const { container } = render(
    <Stage
      field={{ ...wave, links: [{ label: 'Source', href: '/source' }] }}
      open
      phase="read"
      onPlaying={() => {}}
    />
  )
  const windows = container.querySelectorAll('[data-part="window"]')
  expect(windows).toHaveLength(1)
  const layers = [
    ...windows[0].querySelectorAll<HTMLElement>(':scope > [data-layer]'),
  ]
  expect(layers.map((layer) => layer.dataset.layer)).toEqual([
    'watch',
    'look',
    'read',
  ])
  expect(layers.filter((layer) => !layer.hasAttribute('inert'))).toEqual([
    layers[2],
  ])
  expect(windows[0].nextElementSibling).toHaveTextContent(wave.name)
  expect(windows[0].nextElementSibling?.nextElementSibling).toHaveTextContent(
    wave.line
  )
  expect(
    screen.getByRole('navigation', { name: 'Waveboard links' })
  ).toBeInTheDocument()
})

test('kbui layers follow the available phases and close together', () => {
  const { container, rerender } = render(
    <Stage field={kbui} open phase="try" onPlaying={() => {}} />
  )
  const layers = [...container.querySelectorAll<HTMLElement>('[data-layer]')]
  expect(layers.map((layer) => layer.dataset.layer)).toEqual([
    'try',
    'look',
    'read',
  ])
  expect(layers.filter((layer) => !layer.hasAttribute('inert'))).toEqual([
    layers[0],
  ])
  rerender(
    <Stage field={kbui} open={false} phase={null} onPlaying={() => {}} />
  )
  expect(layers.every((layer) => layer.hasAttribute('inert'))).toBe(true)
})

test('a one-phase project has just its original demo in the window', () => {
  const { container } = render(
    <Stage
      field={{ ...wave, demo: 'waveboard', phases: ['try'] }}
      open
      phase="try"
      onPlaying={() => {}}
    />
  )
  const layers = container.querySelectorAll(
    '[data-part="window"] > [data-layer]'
  )
  expect(layers).toHaveLength(1)
  expect(layers[0]).toHaveAttribute('data-layer', 'try')
  expect(
    within(layers[0] as HTMLElement).getByRole('button', {
      name: 'Tokens, ready',
    })
  ).toBeInTheDocument()
})
