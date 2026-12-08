import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { fieldsFor } from '@app/eclipse/fields'
import { listedCatalog } from '@app/portfolio/content'
import { ProjectViewNav } from './ProjectViewNav'

const [waveboard] = fieldsFor(listedCatalog, 'work')

test('Waveboard links to each available view and marks Watch current', () => {
  render(<ProjectViewNav field={waveboard} phase="watch" onPoint={vi.fn()} />, {
    wrapper: MemoryRouter,
  })
  const links = within(
    screen.getByRole('navigation', { name: 'Waveboard views' })
  ).getAllByRole('link')
  expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
    'Watch',
    'Look',
    'Read',
  ])
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    '/work/waveboard',
    '/work/waveboard/look',
    '/work/waveboard/read',
  ])
  expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([
    'page',
    null,
    null,
  ])
})

test('a closed project and a project with one phase have no orbit', () => {
  const { rerender } = render(
    <ProjectViewNav field={null} phase={null} onPoint={vi.fn()} />,
    { wrapper: MemoryRouter }
  )
  expect(screen.queryByRole('navigation')).toBeNull()
  rerender(
    <ProjectViewNav
      field={{ ...waveboard, phases: ['try'] }}
      phase="try"
      onPoint={vi.fn()}
    />
  )
  expect(screen.queryByRole('navigation')).toBeNull()
})

test('keyboard focus and pointing light the named moon', () => {
  const onPoint = vi.fn()
  render(<ProjectViewNav field={waveboard} phase="watch" onPoint={onPoint} />, {
    wrapper: MemoryRouter,
  })
  const read = screen.getByRole('link', { name: 'Read' })
  fireEvent.pointerEnter(read)
  expect(onPoint).toHaveBeenLastCalledWith(2)
  fireEvent.pointerLeave(read)
  expect(onPoint).toHaveBeenLastCalledWith(null)
  fireEvent.focus(read)
  expect(onPoint).toHaveBeenLastCalledWith(2)
  fireEvent.blur(read)
  expect(onPoint).toHaveBeenLastCalledWith(null)
})

test('a touch press lights the moon and release clears it', () => {
  const onPress = vi.fn()
  render(
    <ProjectViewNav
      field={waveboard}
      phase="read"
      onPoint={vi.fn()}
      onPress={onPress}
    />,
    { wrapper: MemoryRouter }
  )
  const watch = screen.getByRole('link', { name: 'Watch' })
  fireEvent.pointerDown(watch, { pointerType: 'touch' })
  fireEvent.pointerUp(watch, { pointerType: 'touch' })
  expect(onPress.mock.calls).toEqual([[0], [null]])
})

test('only an unmodified activation of the current Watch link toggles playback', () => {
  const toggle = vi.fn()
  const { rerender } = render(
    <ProjectViewNav
      field={waveboard}
      phase="watch"
      onPoint={vi.fn()}
      onToggleWatch={toggle}
    />,
    { wrapper: MemoryRouter }
  )
  const watch = screen.getByRole('link', { name: 'Watch' })
  fireEvent.click(watch, { ctrlKey: true })
  expect(toggle).not.toHaveBeenCalled()
  fireEvent.click(watch)
  expect(toggle).toHaveBeenCalledTimes(1)
  rerender(
    <ProjectViewNav
      field={waveboard}
      phase="read"
      onPoint={vi.fn()}
      onToggleWatch={toggle}
    />
  )
  fireEvent.click(watch)
  expect(toggle).toHaveBeenCalledTimes(1)
})
