import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { MARKS, posed } from '@app/eclipse/marks'
import { fieldsFor } from '@app/eclipse/fields'
import { listedCatalog } from '@app/portfolio/content'
import { startRun, steer, stepRun } from '@app/eclipse/wave-runner'
import { WaveSea } from './WaveSea'
import { FieldPanel } from './FieldPanel'

const [wave] = fieldsFor(listedCatalog, 'work')

test('the unchanged mark starts play and collecting a pearl reveals the first score', () => {
  vi.useFakeTimers()
  try {
    render(<FieldPanel field={wave} open />)
    const stage = within(screen.getByRole('region', { name: 'Waveboard' }))
    const mark = stage.getByRole('button', { name: 'Ride the waves' })
    expect(
      Array.from(mark.querySelectorAll('svg path, svg circle'), (el) =>
        el.getAttribute('d')
      )
    ).toEqual(posed(MARKS.wave, 0).map((part) => part.d))
    expect(stage.queryByLabelText('Round score')).toBeNull()
    fireEvent.click(mark)
    expect(screen.queryByRole('region', { name: 'Game cookies' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cookie settings' })).toBeNull()
    expect(stage.queryByLabelText('Round score')).toBeNull()
    const sea = stage.getByRole('group', { name: 'Choose a wave' })
    expect(sea.querySelectorAll('use')).toHaveLength(0)
    expect(
      Array.from(sea.querySelectorAll('[data-icon] path'), (p) =>
        p.getAttribute('d')
      )
    ).toEqual(posed(MARKS.wave, 0).map((part) => part.d))
    act(() => {
      vi.advanceTimersByTime(650)
    })
    const upperWave = sea.querySelector('[data-icon] path')!
    const ring = sea.querySelector('.wave-ring')!
    const restingCurve = upperWave.getAttribute('d')
    expect(stage.queryByLabelText('Round score')).toBeNull()
    fireEvent.click(stage.getByRole('button', { name: 'Move up' }))
    expect(stage.queryByRole('button', { name: 'Move down' })).toBeNull()
    expect(stage.getByLabelText('Round score')).toHaveTextContent(/^0$/)
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(stage.getByLabelText('Round score')).toHaveTextContent(/^1$/)
    expect(upperWave.getAttribute('d')).not.toBe(restingCurve)
    expect(sea.contains(ring)).toBe(true)
    const rider = sea.querySelector('.wave-rider')!
    expect(ring.getAttribute('cx')).toBe(rider.getAttribute('cx'))
    expect(ring.getAttribute('cy')).toBe(rider.getAttribute('cy'))
    expect(ring).toHaveAttribute('data-caught')
    fireEvent.click(stage.getByRole('button', { name: 'Back to board' }))
    expect(mark).toHaveFocus()
    expect(stage.getByLabelText(wave.video!.alt).closest('[inert]')).toBeNull()
  } finally {
    vi.useRealTimers()
  }
})

test('a reef stops play and the waves return to the mark before replay', () => {
  vi.useFakeTimers()
  try {
    render(<FieldPanel field={wave} open />)
    const stage = within(screen.getByRole('region', { name: 'Waveboard' }))
    fireEvent.click(stage.getByRole('button', { name: 'Ride the waves' }))
    act(() => vi.advanceTimersByTime(650))
    fireEvent.click(stage.getByRole('button', { name: 'Move up' }))
    act(() => vi.advanceTimersByTime(1000))
    fireEvent.click(stage.getByRole('button', { name: 'Ride the middle wave' }))
    for (let t = 0; t < 2400 && !stage.queryByText(/^Reef hit/); t += 32) {
      act(() => vi.advanceTimersByTime(32))
    }
    expect(stage.getByText(/^Reef hit/)).toBeInTheDocument()
    expect(stage.queryByRole('button', { name: 'Play again' })).toBeNull()
    const paths = stage
      .getByRole('group', { name: 'Choose a wave' })
      .querySelectorAll('[data-icon] path')
    expect(
      stage
        .getByRole('group', { name: 'Choose a wave' })
        .querySelector('.wave-impact-ring')
    ).not.toBeNull()
    const impact = paths[0].getAttribute('d')
    act(() => vi.advanceTimersByTime(240))
    expect(paths[0].getAttribute('d')).not.toBe(impact)
    expect(stage.queryByRole('button', { name: 'Play again' })).toBeNull()
    act(() => vi.advanceTimersByTime(600))
    expect(Array.from(paths, (p) => p.getAttribute('d'))).toEqual(
      posed(MARKS.wave, 0).map((part) => part.d)
    )
    expect(stage.getByLabelText('Round score')).toHaveTextContent(/^1$/)
    expect(
      stage
        .getByRole('group', { name: 'Choose a wave' })
        .querySelector('.wave-rider, .wave-ring, .wave-reef, .wave-impact-ring')
    ).toBeNull()
    fireEvent.click(stage.getByRole('button', { name: 'Play again' }))
    expect(stage.getByRole('button', { name: 'Move up' })).toBeVisible()
  } finally {
    vi.useRealTimers()
  }
})

test('a lane landing compresses, rebounds once, and returns to round', () => {
  let run = steer(startRun(), 0)
  while (run.rail !== 0) run = stepRun(run, 1)
  const frame = (ticks: number, reducedMotion = false) => (
    <WaveSea
      run={stepRun(run, ticks)}
      water={{ current: null }}
      active
      settle={0}
      reducedMotion={reducedMotion}
      onLane={() => {}}
    />
  )
  const { container, rerender } = render(frame(0))
  const dot = container.querySelector('.wave-rider')!
  const shape = () =>
    Number(dot.getAttribute('ry')) / Number(dot.getAttribute('rx'))
  expect(shape()).toBeLessThan(1)
  rerender(frame(3))
  expect(shape()).toBeLessThan(0.64)
  rerender(frame(13))
  expect(shape()).toBeGreaterThan(1)
  rerender(frame(18))
  expect(shape()).toBe(1)
  rerender(frame(2, true))
  expect(shape()).toBe(1)
})

test('the arrow cues teach up, then down, then start the course hands-free', () => {
  vi.useFakeTimers()
  try {
    render(<FieldPanel field={wave} open />)
    fireEvent.click(screen.getByRole('button', { name: 'Ride the waves' }))
    const cues = screen.getByRole('group', { name: 'Steer' })
    expect(cues).toHaveAttribute('data-cue', 'up')
    act(() => vi.advanceTimersByTime(749))
    expect(cues).toHaveAttribute('data-cue', 'up')
    act(() => vi.advanceTimersByTime(1))
    expect(cues).toHaveAttribute('data-cue', 'down')
    expect(screen.queryByLabelText('Round score')).toBeNull()
    act(() => vi.advanceTimersByTime(749))
    expect(cues).toHaveAttribute('data-cue', 'down')
    act(() => vi.advanceTimersByTime(1))
    expect(screen.queryByRole('group', { name: 'Steer' })).toBeNull()
    expect(screen.getByLabelText('Round score')).toHaveTextContent(/^0$/)
    const ring = document.querySelector('.wave-ring')!
    const before = ring.getAttribute('cx')
    act(() => vi.advanceTimersByTime(100))
    expect(ring.getAttribute('cx')).not.toBe(before)
  } finally {
    vi.useRealTimers()
  }
})
