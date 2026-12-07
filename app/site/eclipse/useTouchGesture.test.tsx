import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { renderAt, stubReducedMotion, stubViewport } from './test-site'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
beforeEach(() => {
  vi.useFakeTimers()
  stubReducedMotion(false)
  stubViewport(390, 844)
})
const settle = (ms = 4000) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })
const CLOSE_TRAVEL = 844 * 0.45
const BIO_TRAVEL = 844 * 0.35

type Point = [number, number]
function touch(type: string, target: Element, points: Point[]) {
  const touches = points.map(([clientX, clientY], identifier) => ({
    clientX,
    clientY,
    identifier,
  }))
  const event = new TouchEvent(type, {
    touches,
    changedTouches: touches,
    bubbles: true,
    cancelable: true,
  } as unknown as TouchEventInit)
  act(() => {
    target.dispatchEvent(event)
  })
  return event
}
/** Moves one finger from `from` to `to` in even steps over `ms`; returns the moves. */
function drag(
  target: Element,
  from: Point,
  to: Point,
  { ms = 600, steps = 12, lift = true } = {}
) {
  touch('touchstart', target, [from])
  const moves: TouchEvent[] = []
  for (let i = 1; i <= steps; i++) {
    settle(ms / steps)
    const t = i / steps
    moves.push(
      touch('touchmove', target, [
        [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t],
      ])
    )
  }
  if (lift) touch('touchend', target, [])
  return moves
}
const stageOpen = (c: HTMLElement, id = 'kbui') =>
  Number(
    c
      .querySelector<HTMLElement>(`[data-stage="${id}"]`)
      ?.style.getPropertyValue('--o') ?? NaN
  )
const kbuiLine = (c: HTMLElement) => c.querySelector('[data-stage="kbui"] > p')!

test('dragging down 60% closes the project', () => {
  const r = renderAt('/work/kbui')
  settle()
  drag(kbuiLine(r.container), [200, 200], [200, 200 + CLOSE_TRAVEL * 0.6])
  settle()
  expect(r.location()).toBe('/')
  expect(document.activeElement).toBe(screen.getByLabelText('Open kbui'))
})

test('a short slow drag springs back', () => {
  const r = renderAt('/work/kbui')
  settle()
  const moves = drag(kbuiLine(r.container), [200, 200], [200, 260])
  expect(moves.at(-1)!.defaultPrevented).toBe(true)
  settle()
  expect(r.location()).toBe('/work/kbui')
  expect(stageOpen(r.container)).toBe(1)
})

test('a second finger cancels the drag and is never prevented', () => {
  const r = renderAt('/work/kbui')
  settle()
  const line = kbuiLine(r.container)
  const moves = drag(line, [200, 200], [200, 300], { lift: false })
  expect(moves.at(-1)!.defaultPrevented).toBe(true)
  const pinch = touch('touchmove', line, [
    [200, 320],
    [260, 420],
  ])
  expect(pinch.defaultPrevented).toBe(false)
  settle(16)
  const after = touch('touchmove', line, [[200, 600]])
  expect(after.defaultPrevented).toBe(false)
  touch('touchend', line, [])
  settle()
  expect(r.location()).toBe('/work/kbui')
  expect(stageOpen(r.container)).toBe(1)
})

test('a tap with no movement still clicks', () => {
  const r = renderAt('/work/kbui')
  settle()
  const back = screen.getByRole('link', { name: 'Back to home' })
  touch('touchstart', back, [[20, 20]])
  touch('touchend', back, [])
  fireEvent.click(back)
  settle()
  expect(r.location()).toBe('/')
})

test('a cancelled drag does not click', () => {
  const r = renderAt('/work/kbui')
  settle()
  const look = screen.getByRole('link', { name: 'Look' })
  touch('touchstart', look, [[100, 100]])
  settle(50)
  touch('touchmove', look, [[100, 120]])
  settle(50)
  touch('touchmove', look, [[100, 100]])
  settle(50)
  touch('touchend', look, [])
  fireEvent.click(look)
  expect(r.location()).toBe('/work/kbui')
  settle()
  fireEvent.click(look)
  expect(r.location()).toBe('/work/kbui/look')
})

test('resize mid-drag cancels', () => {
  const r = renderAt('/work/kbui')
  settle()
  const line = kbuiLine(r.container)
  const moves = drag(line, [200, 200], [200, 200 + CLOSE_TRAVEL * 0.6], {
    lift: false,
  })
  expect(moves.at(-1)!.defaultPrevented).toBe(true)
  fireEvent(window, new Event('resize'))
  const after = touch('touchmove', line, [[200, 600]])
  expect(after.defaultPrevented).toBe(false)
  touch('touchend', line, [])
  settle()
  expect(r.location()).toBe('/work/kbui')
  expect(stageOpen(r.container)).toBe(1)
})

test('visibilitychange mid-drag cancels', () => {
  const r = renderAt('/work/kbui')
  settle()
  const line = kbuiLine(r.container)
  const moves = drag(line, [200, 200], [200, 200 + CLOSE_TRAVEL * 0.6], {
    lift: false,
  })
  expect(moves.at(-1)!.defaultPrevented).toBe(true)
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  fireEvent(document, new Event('visibilitychange'))
  vi.restoreAllMocks()
  expect(touch('touchmove', line, [[200, 600]]).defaultPrevented).toBe(false)
  touch('touchend', line, [])
  settle()
  expect(r.location()).toBe('/work/kbui')
  expect(stageOpen(r.container)).toBe(1)
})

function readPanel(c: HTMLElement, scrollTop: number) {
  const read = c.querySelector<HTMLElement>(
    '[data-stage="kbui"] [data-phase="read"]'
  )!
  Object.defineProperty(read, 'scrollTop', {
    value: scrollTop,
    writable: true,
    configurable: true,
  })
  return read.querySelector('p')!
}

test('Read scrolled down keeps its scroll', () => {
  const r = renderAt('/work/kbui/read')
  settle()
  const moves = drag(readPanel(r.container, 40), [200, 200], [200, 500])
  expect(moves.some((m) => m.defaultPrevented)).toBe(false)
  settle()
  expect(r.location()).toBe('/work/kbui/read')
})

test('Read at the top claims the first downward move', () => {
  const r = renderAt('/work/kbui/read')
  settle()
  const lead = readPanel(r.container, 0)
  touch('touchstart', lead, [[200, 200]])
  expect(touch('touchmove', lead, [[200, 202]]).defaultPrevented).toBe(true)
})

test('Read at the top lets an upward move scroll', () => {
  const r = renderAt('/work/kbui/read')
  settle()
  const lead = readPanel(r.container, 0)
  const moves = drag(lead, [200, 400], [200, 100])
  expect(moves.some((m) => m.defaultPrevented)).toBe(false)
})

test('the stage follows the finger', () => {
  const r = renderAt('/work/kbui')
  settle()
  drag(kbuiLine(r.container), [200, 200], [200, 200 + CLOSE_TRAVEL * 0.5], {
    lift: false,
  })
  settle(16)
  const open = stageOpen(r.container)
  expect(open).toBeGreaterThan(0.4)
  expect(open).toBeLessThan(0.6)
})

test('begin during a pin is a no-op', () => {
  const r = renderAt('/work/kbui')
  settle()
  const line = kbuiLine(r.container)
  drag(line, [200, 200], [200, 320], { ms: 80, steps: 8 })
  const released = stageOpen(r.container)
  expect(released).toBeLessThan(1)
  drag(line, [200, 200], [200, 260], { ms: 48, steps: 3 })
  expect(stageOpen(r.container)).toBeLessThan(released)
  settle()
  expect(r.location()).toBe('/')
  expect(stageOpen(r.container)).toBe(0)
})

test('reduced motion: nothing follows, release snaps', () => {
  stubReducedMotion(true)
  const r = renderAt('/work/kbui')
  settle()
  const line = kbuiLine(r.container)
  drag(line, [200, 200], [200, 200 + CLOSE_TRAVEL * 0.6], { lift: false })
  settle(16)
  expect(stageOpen(r.container)).toBe(1)
  touch('touchend', line, [])
  settle(16)
  expect(stageOpen(r.container)).toBe(0)
  expect(r.location()).toBe('/')
})

test('dragging the bio down closes it', () => {
  const r = renderAt('/about')
  settle()
  const paragraph = r.container.querySelector('[data-part="bio"] p')!
  drag(paragraph, [200, 300], [200, 300 + BIO_TRAVEL * 0.6])
  settle()
  expect(r.location()).toBe('/')
})

test('the bio toggle and contact links start no gesture', () => {
  const r = renderAt('/about')
  settle()
  for (const handle of [
    r.container.querySelector('[data-part="line"] a')!,
    r.container.querySelector('[data-part="rim"] a')!,
  ]) {
    const moves = drag(handle, [200, 300], [200, 300 + BIO_TRAVEL * 0.6])
    expect(moves.some((m) => m.defaultPrevented)).toBe(false)
  }
  settle()
  expect(r.location()).toBe('/about')
})

test('playgrounds and controls marked data-own-touch start no gesture', () => {
  const r = renderAt('/work/kbui')
  settle()
  const iframe = r.container.querySelector('[data-stage="kbui"] iframe')!
  const owned = kbuiLine(r.container)
  owned.setAttribute('data-own-touch', '')
  for (const handle of [iframe, owned]) {
    const moves = drag(handle, [200, 200], [200, 200 + CLOSE_TRAVEL * 0.6])
    expect(moves.some((m) => m.defaultPrevented)).toBe(false)
  }
  settle()
  expect(r.location()).toBe('/work/kbui')
})

test('the open game blocks gestures', () => {
  const r = renderAt('/work/waveboard')
  settle()
  fireEvent.click(screen.getByRole('button', { name: 'Ride the waves' }))
  settle()
  expect(r.container.querySelector('.crest-game')).not.toBeNull()
  const line = r.container.querySelector('[data-stage="waveboard"] > p')!
  const moves = drag(line, [200, 200], [200, 200 + CLOSE_TRAVEL * 0.6])
  expect(moves.some((m) => m.defaultPrevented)).toBe(false)
  settle()
  expect(r.location()).toBe('/work/waveboard')
})
