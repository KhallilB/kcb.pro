import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { MARKS, posed } from '@app/eclipse/marks'
import { fieldsFor } from '@app/eclipse/fields'
import { listedCatalog } from '@app/portfolio/content'
import { startRun, steer, stepRun } from '@app/eclipse/wave-runner'
import { WaveSea } from './WaveSea'
import { FieldPanel } from './FieldPanel'
import { forgetTouch } from './touch-seen'
import { stubMedia } from './test-site'

afterEach(() => {
  forgetTouch()
  vi.unstubAllGlobals()
})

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
    expect(stage.getByLabelText(wave.videos[0].alt).closest('[inert]')).toBeNull()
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
      dragSteer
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

test('a coarse pointer gets wave cues: top, then bottom, then play', () => {
  stubMedia({ coarse: true })
  vi.useFakeTimers()
  try {
    render(<FieldPanel field={wave} open />)
    fireEvent.click(screen.getByRole('button', { name: 'Ride the waves' }))
    act(() => vi.advanceTimersByTime(650))
    expect(screen.queryByRole('group', { name: 'Steer' })).toBeNull()
    const cued = () =>
      [...document.querySelectorAll('.sea-hit')]
        .filter((r) => r.hasAttribute('data-cue'))
        .map((r) => r.getAttribute('aria-label'))
    expect(cued()).toEqual(['Ride the high wave'])
    expect(document.querySelectorAll('.wave-tap')).toHaveLength(1)
    act(() => vi.advanceTimersByTime(750))
    expect(cued()).toEqual(['Ride the low wave'])
    expect(document.querySelectorAll('.wave-tap')).toHaveLength(1)
    act(() => vi.advanceTimersByTime(750))
    expect(cued()).toEqual([])
    expect(document.querySelectorAll('.wave-tap')).toHaveLength(0)
    expect(screen.getByLabelText('Round score')).toHaveTextContent(/^0$/)
  } finally {
    vi.useRealTimers()
  }
})

function openSea() {
  render(<FieldPanel field={wave} open />)
  fireEvent.click(screen.getByRole('button', { name: 'Ride the waves' }))
  act(() => vi.advanceTimersByTime(650))
  return screen.getByRole('group', { name: 'Choose a wave' })
}
const press = (el: Element, type: string, clientY: number) =>
  fireEvent(
    el,
    Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
      clientX: 100,
      clientY,
      pointerId: 1,
      button: 0,
      isPrimary: true,
    })
  )
const target = (sea: Element) =>
  sea.querySelector('[aria-pressed="true"]')!.getAttribute('aria-label')

function withTouchSea(run: () => void, { scale = 1 } = {}) {
  const proto = SVGSVGElement.prototype as unknown as Record<string, unknown>
  const saved = proto.getScreenCTM
  proto.getScreenCTM = () => ({
    inverse: () => ({ a: 1, b: 0, c: 0, d: scale, e: 0, f: 0 }),
  })
  vi.useFakeTimers()
  try {
    run()
  } finally {
    vi.useRealTimers()
    proto.getScreenCTM = saved
  }
}

test('a pointer press steers once and its click is ignored', () =>
  withTouchSea(() => {
    const sea = openSea()
    const low = within(sea as HTMLElement).getByRole('button', {
      name: 'Ride the low wave',
    })
    press(sea, 'pointerdown', 300)
    expect(target(sea)).toBe('Ride the low wave')
    press(sea, 'pointerup', 300)
    fireEvent.click(low)
    expect(screen.queryByLabelText('Round score')).toHaveTextContent(/^0$/)
    // The ignored click did not re-steer; a later press and click still work.
    press(sea, 'pointerdown', 20)
    press(sea, 'pointerup', 20)
    fireEvent.click(low)
    expect(target(sea)).toBe('Ride the high wave')
  }))

test('a click with no press still steers, and a stale press cannot swallow it', () =>
  withTouchSea(() => {
    const sea = openSea()
    const low = within(sea as HTMLElement).getByRole('button', {
      name: 'Ride the low wave',
    })
    fireEvent.click(low)
    expect(target(sea)).toBe('Ride the low wave')
    press(sea, 'pointerdown', 20)
    press(sea, 'pointercancel', 20)
    act(() => vi.advanceTimersByTime(1000))
    fireEvent.click(low)
    expect(target(sea)).toBe('Ride the low wave')
  }))

test('a failed pointer capture still steers', () =>
  withTouchSea(() => {
    const sea = openSea() as unknown as { setPointerCapture: () => void }
    sea.setPointerCapture = () => {
      throw new DOMException('no active pointer', 'NotFoundError')
    }
    press(sea as unknown as Element, 'pointerdown', 300)
    expect(target(sea as unknown as Element)).toBe('Ride the low wave')
  }))

test('dragging crosses lanes while running and not while paused', () =>
  withTouchSea(() => {
    const sea = openSea()
    press(sea, 'pointerdown', 20)
    press(sea, 'pointermove', 150)
    expect(target(sea)).toBe('Ride the middle wave')
    press(sea, 'pointermove', 300)
    expect(target(sea)).toBe('Ride the low wave')
    press(sea, 'pointerup', 300)
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
    press(sea, 'pointerdown', 20)
    const gate = document.querySelector('.wave-reader')!.textContent
    press(sea, 'pointermove', 300)
    expect(document.querySelector('.wave-reader')!.textContent).toBe(gate)
    expect(target(sea)).toBe('Ride the high wave')
  }))

test('a wobble under 16 px stays one tap', () =>
  withTouchSea(
    () => {
      const sea = openSea()
      press(sea, 'pointerdown', 30)
      expect(target(sea)).toBe('Ride the high wave')
      press(sea, 'pointermove', 38)
      expect(target(sea)).toBe('Ride the high wave')
      press(sea, 'pointermove', 47)
      expect(target(sea)).toBe('Ride the middle wave')
    },
    { scale: 4 }
  ))

test('a boundary jitter cannot flip lanes', () =>
  withTouchSea(() => {
    const sea = openSea()
    press(sea, 'pointerdown', 20)
    for (const [y, name] of [
      [150, 'middle'],
      [120, 'middle'],
      [130, 'middle'],
      [100, 'high'],
    ] as const) {
      press(sea, 'pointermove', y)
      expect(target(sea)).toBe(`Ride the ${name} wave`)
    }
  }))

const held = (sea: Element) =>
  [...sea.querySelectorAll('.sea-hit')]
    .filter((r) => r.hasAttribute('data-held'))
    .map((r) => r.getAttribute('aria-label'))

test('the pressed lane is highlighted and follows the drag', () =>
  withTouchSea(() => {
    const sea = openSea()
    press(sea, 'pointerdown', 300)
    expect(held(sea)).toEqual(['Ride the low wave'])
    press(sea, 'pointermove', 150)
    expect(held(sea)).toEqual(['Ride the middle wave'])
    act(() => vi.advanceTimersByTime(400))
    press(sea, 'pointerup', 150)
    act(() => vi.advanceTimersByTime(0))
    expect(held(sea)).toEqual([])
  }))

test('a refused capture and a lift outside the sea clear the highlight', () =>
  withTouchSea(() => {
    const sea = openSea() as unknown as { setPointerCapture: () => void }
    sea.setPointerCapture = () => {
      throw new DOMException('no active pointer', 'NotFoundError')
    }
    press(sea as unknown as Element, 'pointerdown', 300)
    expect(held(sea as unknown as Element)).toEqual(['Ride the low wave'])
    press(document.body, 'pointerup', 300)
    act(() => vi.advanceTimersByTime(150))
    expect(held(sea as unknown as Element)).toEqual([])
  }))

test('losing pointer capture clears the highlight', () =>
  withTouchSea(() => {
    const sea = openSea()
    press(sea, 'pointerdown', 300)
    press(sea, 'lostpointercapture', 300)
    act(() => vi.advanceTimersByTime(150))
    expect(held(sea)).toEqual([])
  }))

test('a quick tap flashes its lane for 150 ms', () =>
  withTouchSea(() => {
    const sea = openSea()
    press(sea, 'pointerdown', 300)
    press(sea, 'pointerup', 300)
    act(() => vi.advanceTimersByTime(149))
    expect(held(sea)).toEqual(['Ride the low wave'])
    act(() => vi.advanceTimersByTime(1))
    expect(held(sea)).toEqual([])
  }))

test('the highlight is not announced', () =>
  withTouchSea(() => {
    const sea = openSea()
    const low = () => sea.querySelectorAll('.sea-hit')[2]
    const read = () =>
      ['role', 'aria-label', 'aria-pressed'].map((a) => low().getAttribute(a))
    press(sea, 'pointerdown', 300)
    const during = read()
    expect(low()).toHaveAttribute('data-held')
    press(sea, 'pointerup', 300)
    act(() => vi.advanceTimersByTime(200))
    expect(low()).not.toHaveAttribute('data-held')
    expect(read()).toEqual(during)
  }))

test('a pointer press never moves focus', () =>
  withTouchSea(() => {
    const sea = openSea()
    for (const pointerType of ['mouse', 'touch']) {
      const down = Object.assign(
        new Event('pointerdown', { bubbles: true, cancelable: true }),
        {
          clientX: 100,
          clientY: 300,
          pointerId: 1,
          button: 0,
          isPrimary: true,
          pointerType,
        }
      )
      expect(fireEvent(sea, down)).toBe(false)
      press(sea, 'pointerup', 300)
    }
  }))

test('a reef hit vibrates once', () =>
  withTouchSea(() => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', {
      value: vibrate,
      configurable: true,
    })
    try {
      const stage = within(document.body)
      openSea()
      fireEvent.click(stage.getByRole('button', { name: 'Move up' }))
      act(() => vi.advanceTimersByTime(1000))
      fireEvent.click(
        stage.getByRole('button', { name: 'Ride the middle wave' })
      )
      for (let t = 0; t < 2400 && !stage.queryByText(/^Reef hit/); t += 32) {
        act(() => vi.advanceTimersByTime(32))
      }
      act(() => vi.advanceTimersByTime(1000))
      expect(vibrate).toHaveBeenCalledTimes(1)
      expect(vibrate).toHaveBeenCalledWith(15)
    } finally {
      delete (navigator as unknown as Record<string, unknown>).vibrate
    }
  }))
