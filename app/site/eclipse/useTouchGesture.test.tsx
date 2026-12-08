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
function touch(
  type: string,
  target: Element,
  points: Point[],
  extra: Record<string, unknown> = {}
) {
  const touches = points.map(([clientX, clientY], identifier) => ({
    clientX,
    clientY,
    identifier,
    ...extra,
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

test('a touch with no candidates never swallows the click', () => {
  const r = renderAt('/')
  settle()
  const field = screen.getByLabelText('Open kbui')
  touch('touchstart', field, [[200, 200]])
  settle(50)
  touch('touchmove', field, [[200, 240]])
  settle(50)
  touch('touchend', field, [])
  fireEvent.click(field)
  expect(r.location()).toBe('/work/kbui')
})

const PHASE_TRAVEL = 390 * 0.6
const waveLine = (c: HTMLElement) =>
  c.querySelector('[data-stage="waveboard"] > p')!
const waveLayer = (c: HTMLElement, id: string) =>
  c.querySelector<HTMLElement>(`[data-stage="waveboard"] [data-layer="${id}"]`)!
const visibleLayers = (c: HTMLElement) =>
  [...c.querySelectorAll<HTMLElement>('[data-stage="waveboard"] [data-layer]')]
    .filter((layer) => layer.style.visibility === 'visible')
    .map((layer) => layer.dataset.layer)
// A settled layer has no clip: treat it as fully revealed.
const radius = (layer: HTMLElement) =>
  Number(/circle\(([\d.]+)px/.exec(layer.style.clipPath)?.[1] ?? Infinity)
const swipeLeft = (target: Element, share: number, lift = true) =>
  drag(target, [300, 200], [300 - PHASE_TRAVEL * share, 200], { lift })

test("the neighbour's moon lights past halfway", () => {
  const r = renderAt('/work/waveboard')
  settle()
  const line = waveLine(r.container)
  const look = r.container.querySelector('[data-moon="look"]')!
  swipeLeft(line, 0.4, false)
  settle(1000)
  expect(look.hasAttribute('data-on')).toBe(false)
  touch('touchmove', line, [[300 - PHASE_TRAVEL * 0.6, 200]])
  settle(1000)
  expect(look.hasAttribute('data-on')).toBe(true)
})

test('phase scrub reveals the neighbour and commit keeps its motion', () => {
  const r = renderAt('/work/waveboard')
  settle()
  const line = waveLine(r.container)
  const look = waveLayer(r.container, 'look')
  swipeLeft(line, 0.6, false)
  settle(16)
  expect(look.style.visibility).toBe('visible')
  const radii = [radius(look)]
  expect(radii[0]).toBeLessThan(Infinity)
  touch('touchend', line, [])
  expect(r.location()).toBe('/work/waveboard/look')
  for (let i = 0; i < 60; i++) {
    settle(16)
    radii.push(radius(look))
  }
  radii.slice(1).forEach((r, i) => expect(r).toBeGreaterThanOrEqual(radii[i]))
  expect(radii.at(-1)).toBe(Infinity)
  expect(visibleLayers(r.container)).toEqual(['look'])
})

test('phase scrub cancel restores the current view', () => {
  const r = renderAt('/work/waveboard')
  settle()
  const moves = swipeLeft(waveLine(r.container), 0.2)
  expect(moves.at(-1)!.defaultPrevented).toBe(true)
  settle()
  expect(r.location()).toBe('/work/waveboard')
  expect(visibleLayers(r.container)).toEqual(['watch'])
  expect(waveLayer(r.container, 'watch').style.clipPath).toBe('')
})

test('a left swipe moves to the next view and replaces history', () => {
  const r = renderAt('/work/waveboard')
  settle()
  swipeLeft(waveLine(r.container), 0.6)
  settle()
  expect(r.location()).toBe('/work/waveboard/look')
  act(() => r.go(-1))
  settle()
  expect(r.location()).toBe('/work/waveboard/look')
})

test('a swipe with no neighbour does nothing', () => {
  const r = renderAt('/work/waveboard')
  settle()
  const moves = drag(
    waveLine(r.container),
    [100, 200],
    [100 + PHASE_TRAVEL * 0.6, 200]
  )
  expect(moves.some((m) => m.defaultPrevented)).toBe(false)
  settle()
  expect(r.location()).toBe('/work/waveboard')
  expect(visibleLayers(r.container)).toEqual(['watch'])
})

test('swipes over the filmstrip belong to it', () => {
  const r = renderAt('/work/waveboard/look')
  settle()
  const strip = r.container.querySelector(
    '[data-stage="waveboard"] [data-part="filmstrip"]'
  )!
  const moves = swipeLeft(strip, 0.6)
  expect(moves.some((m) => m.defaultPrevented)).toBe(false)
  settle()
  expect(r.location()).toBe('/work/waveboard/look')
})

test('the playground iframe exists once the project opens', () => {
  renderAt('/work/kbui/look')
  settle()
  const iframe = document.querySelector('[data-stage="kbui"] iframe')
  expect(iframe).not.toBeNull()
  expect(iframe!.getAttribute('loading')).toBe('lazy')
})

test('a tap on the neighbour during a cancel lands on it', () => {
  const r = renderAt('/work/waveboard')
  settle()
  swipeLeft(waveLine(r.container), 0.2)
  settle(16)
  fireEvent.click(screen.getByRole('link', { name: 'Look' }))
  settle()
  expect(r.location()).toBe('/work/waveboard/look')
  expect(visibleLayers(r.container)).toEqual(['look'])
  expect(waveLayer(r.container, 'look').style.clipPath).toBe('')
})

test('a zoomed-in pan is left to the browser', () => {
  vi.stubGlobal('visualViewport', { scale: 2 })
  const r = renderAt('/work/kbui')
  settle()
  const moves = drag(
    kbuiLine(r.container),
    [200, 200],
    [200, 200 + CLOSE_TRAVEL]
  )
  expect(moves.some((m) => m.defaultPrevented)).toBe(false)
  settle()
  expect(r.location()).toBe('/work/kbui')
})

test('a stylus drag starts nothing', () => {
  const r = renderAt('/work/kbui')
  settle()
  const line = kbuiLine(r.container)
  const stylus = { touchType: 'stylus' }
  touch('touchstart', line, [[200, 200]], stylus)
  settle(300)
  const move = touch('touchmove', line, [[200, 200 + CLOSE_TRAVEL]], stylus)
  touch('touchend', line, [])
  expect(move.defaultPrevented).toBe(false)
  settle()
  expect(r.location()).toBe('/work/kbui')
})

describe('the gallery strip', () => {
  function stubScroll(
    strip: Element,
    scrollWidth: number,
    clientWidth: number
  ) {
    Object.defineProperty(strip, 'scrollWidth', { value: scrollWidth })
    Object.defineProperty(strip, 'clientWidth', { value: clientWidth })
  }
  const stripOf = (c: HTMLElement) =>
    c.querySelector('[data-stage="waveboard"] [data-part="strip"]')!

  test('keeps its swipes while it scrolls sideways', () => {
    const r = renderAt('/work/waveboard/look')
    settle()
    const strip = stripOf(r.container)
    stubScroll(strip, 1170, 390)
    const moves = swipeLeft(strip, 0.6)
    expect(moves.some((m) => m.defaultPrevented)).toBe(false)
    settle()
    expect(r.location()).toBe('/work/waveboard/look')
  })

  test('passes swipes on when it does not scroll', () => {
    const r = renderAt('/work/waveboard/look')
    settle()
    const strip = stripOf(r.container)
    stubScroll(strip, 0, 0)
    swipeLeft(strip, 0.6)
    settle()
    expect(r.location()).not.toBe('/work/waveboard/look')
  })
})
