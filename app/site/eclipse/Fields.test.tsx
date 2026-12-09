import { expect, test } from 'vitest'
import { vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { fieldsFor } from '@app/eclipse/fields'
import { MARKS } from '@app/eclipse/marks'
import { listedCatalog } from '@app/portfolio/content'
import { Fields } from './Fields'
import { Icon } from './Icon'
const work = fieldsFor(listedCatalog, 'work')
test('one link per field, in order, with real hrefs', () => {
  render(
    <MemoryRouter>
      <Fields fields={work} disabled={false} onPeek={() => {}} />
    </MemoryRouter>
  )
  const links = screen.getAllByRole('link')
  expect(
    links.map((a) => [a.getAttribute('aria-label'), a.getAttribute('href')])
  ).toEqual([
    ['Open Waveboard', '/work/waveboard'],
    ['Open kbui', '/work/kbui'],
    ['Open Showcast', '/work/showcast'],
  ])
  expect(links[0].querySelector('path')?.getAttribute('fill')).toBe('#1F2DCB')
  expect(links[0].querySelector('path')?.getAttribute('d')).toMatch(/^M0,0L/)
})
test('each field carries its icon at the first pose', () => {
  const { container } = render(
    <MemoryRouter>
      <Fields fields={work} disabled={false} onPeek={() => {}} />
    </MemoryRouter>
  )
  const waves = container.querySelectorAll('[data-mark="waveboard"] path')
  expect(waves).toHaveLength(3)
  for (const wave of waves) {
    expect(wave.getAttribute('d')).toMatch(/^M.+C/)
    expect(wave).toHaveAttribute('fill', 'none')
  }
})
test('an icon draws its second pose when asked', () => {
  const { container } = render(
    <svg>
      <Icon def={MARKS.switch} pose={1} />
    </svg>
  )
  expect(container.querySelector('circle')?.getAttribute('cx')).toBe('390')
  expect(
    container.querySelector('[data-icon]')?.getAttribute('stroke-width')
  ).toBe('28')
})
test('disabled fields leave the tab order', () => {
  render(
    <MemoryRouter>
      <Fields fields={work} disabled onPeek={() => {}} />
    </MemoryRouter>
  )
  expect(screen.queryAllByRole('link')).toHaveLength(0)
})
test('pointing peeks, pressing peeks harder, leaving clears', () => {
  const onPeek = vi.fn()
  render(
    <MemoryRouter>
      <Fields fields={work} disabled={false} onPeek={onPeek} />
    </MemoryRouter>
  )
  const kbui = screen.getByLabelText('Open kbui')
  fireEvent.pointerEnter(kbui)
  fireEvent.pointerDown(kbui)
  fireEvent.pointerUp(kbui)
  fireEvent.pointerLeave(kbui)
  expect(onPeek.mock.calls).toEqual([
    ['kbui', 1],
    ['kbui', 1.5],
    ['kbui', 1],
    [null, 0],
  ])
})

test('a touch pointerenter alone does not peek', () => {
  const onPeek = vi.fn()
  render(
    <MemoryRouter>
      <Fields fields={work} disabled={false} onPeek={onPeek} />
    </MemoryRouter>
  )
  const kbui = screen.getByLabelText('Open kbui')
  fireEvent.pointerEnter(kbui, { pointerType: 'touch' })
  expect(onPeek).not.toHaveBeenCalled()
  fireEvent.pointerDown(kbui, { pointerType: 'touch' })
  expect(onPeek.mock.calls).toEqual([['kbui', 1.5]])
})

test('a focused field keeps its peek when the pointer leaves another field', () => {
  const onPeek = vi.fn()
  render(
    <MemoryRouter>
      <Fields fields={work} disabled={false} onPeek={onPeek} />
    </MemoryRouter>
  )
  const wave = screen.getByLabelText('Open Waveboard')
  wave.focus()
  const kbui = screen.getByLabelText('Open kbui')
  fireEvent.pointerEnter(kbui)
  fireEvent.pointerLeave(kbui)
  expect(onPeek).toHaveBeenLastCalledWith('waveboard', 1)
})

test('the seams between fields are drawn before the app starts', () => {
  const { container } = render(
    <MemoryRouter>
      <Fields fields={work} disabled={false} onPeek={() => {}} />
    </MemoryRouter>
  )
  expect(
    container.querySelector('[data-part="seams"]')?.getAttribute('d')
  ).toBe('M0,0L-2.6,1.5M0,0L-0.0,-3.0M0,0L2.6,1.5')
})
