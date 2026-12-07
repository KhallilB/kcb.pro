import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Demo } from './index'

afterEach(() => vi.unstubAllGlobals())

test('finishing Tokens frees Controls and offers Reset', () => {
  render(<Demo id="waveboard" mark="wave" />)
  expect(screen.getByText('2 can start now.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Tokens, ready' }))
  expect(
    screen.getByRole('button', { name: 'Controls, ready' })
  ).toBeInTheDocument()
  const board = screen.getByRole('button', {
    name: 'Board, blocked, waits on Type',
  })
  expect(board).toHaveAttribute('aria-disabled', 'true')
  expect(board).not.toBeDisabled()
  fireEvent.click(board)
  expect(screen.getByRole('status')).toHaveTextContent('Board waits on Type.')
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
  expect(
    screen.getByRole('button', { name: 'Tokens, ready' })
  ).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('2 can start now.')
})

test('kbui controls change the theme, accent and corners inside their window', () => {
  vi.stubGlobal('PointerEvent', MouseEvent)
  const { container } = render(<Demo id="kbui" mark="switch" />)
  const panel = container.querySelector<HTMLElement>('.demo-kbui')!
  fireEvent.click(screen.getByRole('switch', { name: 'Dark' }))
  expect(panel).toHaveAttribute('data-theme', 'dark')
  expect(document.documentElement).not.toHaveAttribute('data-theme')
  fireEvent.click(screen.getByRole('radio', { name: 'Green' }))
  expect(panel.style.getPropertyValue('--demo-accent')).toBe('#0C7A56')
  fireEvent.click(screen.getByRole('button', { name: 'Larger corners' }))
  expect(panel.style.getPropertyValue('--demo-radius')).toBe('8px')
})

test('a field without a demo displays its mark', () => {
  const { container } = render(<Demo id="none" mark="ring" />)
  expect(container.querySelector('svg [data-icon] circle')).toHaveAttribute(
    'r',
    '124'
  )
})

test('kbui controls keep their touches from the close gesture', () => {
  render(<Demo id="kbui" mark="switch" />)
  for (const control of [
    screen.getByRole('switch', { name: 'Dark' }),
    screen.getByRole('radio', { name: 'Green' }),
    screen.getByRole('button', { name: 'Larger corners' }),
  ])
    expect(control.closest('[data-own-touch]')).not.toBeNull()
})
