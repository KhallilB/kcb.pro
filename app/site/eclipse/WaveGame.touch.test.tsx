import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { fieldsFor } from '@app/eclipse/fields'
import { listedCatalog } from '@app/portfolio/content'
import { FieldPanel } from './FieldPanel'
import { stubMedia } from './test-site'

const [wave] = fieldsFor(listedCatalog, 'work')

function open() {
  fireEvent.click(screen.getByRole('button', { name: 'Ride the waves' }))
  act(() => vi.advanceTimersByTime(650))
}
const highRect = () =>
  screen.getByRole('button', { name: 'Ride the high wave' })
const down = (el: Element, pointerType: string) =>
  fireEvent(
    el,
    Object.assign(
      new Event('pointerdown', { bubbles: true, cancelable: true }),
      {
        clientX: 100,
        clientY: 20,
        pointerId: 1,
        button: 0,
        isPrimary: true,
        pointerType,
      }
    )
  )

test('a mouse press keeps the arrow cues', () => {
  stubMedia({})
  vi.useFakeTimers()
  try {
    render(<FieldPanel field={wave} open />)
    open()
    down(screen.getByRole('group', { name: 'Choose a wave' }), 'mouse')
    fireEvent.click(screen.getByRole('button', { name: 'Back to board' }))
    open()
    expect(screen.getByRole('group', { name: 'Steer' })).toBeInTheDocument()
    expect(highRect()).not.toHaveAttribute('data-cue')
  } finally {
    vi.useRealTimers()
  }
})

const proto = SVGSVGElement.prototype as unknown as Record<string, unknown>
const ctm = () => ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) })

test('the first touch press switches to wave cues for the rest of the visit', () => {
  stubMedia({})
  proto.getScreenCTM = ctm
  vi.useFakeTimers()
  try {
    render(<FieldPanel field={wave} open />)
    open()
    expect(screen.getByRole('group', { name: 'Steer' })).toBeInTheDocument()
    down(screen.getByRole('group', { name: 'Choose a wave' }), 'touch')
    expect(screen.getByLabelText('Round score')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Back to board' }))
    open()
    expect(screen.queryByRole('group', { name: 'Steer' })).toBeNull()
    expect(highRect()).toHaveAttribute('data-cue')
  } finally {
    vi.useRealTimers()
  }
})
