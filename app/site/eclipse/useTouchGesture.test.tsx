import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { rubberBand } from '@app/eclipse/gesture'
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

test('the open kbui switch puzzle blocks close and phase gestures', () => {
  const r = renderAt('/work/kbui')
  settle()
  fireEvent.click(screen.getByRole('button', { name: 'Play linked switches' }))
  settle()
  const game = r.container.querySelector('.switch-game.icon-game')!
  expect(game).not.toBeNull()
  const downMoves = drag(game, [200, 200], [200, 200 + CLOSE_TRAVEL * 0.6])
  expect(downMoves.some((m) => m.defaultPrevented)).toBe(false)
  const sideMoves = drag(game, [280, 200], [40, 200])
  expect(sideMoves.some((m) => m.defaultPrevented)).toBe(false)
  settle()
  expect(r.location()).toBe('/work/kbui')
})

test('a touch with no candidates never swallows the click', () => {
  const r = renderAt('/')
  settle()
  const field = screen.getByLabelText('Open kbui')
  touch('touchstart', field, [[200, 200]])
  settle(50)
  // Home drags are vertical on a phone: a sideways move leaves no candidate.
  touch('touchmove', field, [[240, 200]])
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

const OPEN_TRAVEL = 422 + 0.62 * 253.5
const plate = (c: HTMLElement) => c.querySelector('[data-part="plate"]')!
function discAt(c: HTMLElement) {
  const disc = c.querySelector<HTMLElement>('[data-part="disc"]')!
  const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(disc.style.transform)
  return { x: Number(m?.[1]), y: Number(m?.[2]) }
}
const openDown = (target: Element, share: number, lift = true) =>
  drag(target, [195, 300], [195, 300 + OPEN_TRAVEL * share], { lift })

describe('closing a field the way it opened', () => {
  test('dragging up on an open Waveboard closes it with the finger', () => {
    const r = renderAt('/work/waveboard')
    settle()
    const line = waveLine(r.container)
    drag(line, [200, 600], [200, 600 - OPEN_TRAVEL * 0.3], { lift: false })
    settle(16)
    expect(stageOpen(r.container, 'waveboard')).toBeCloseTo(0.7, 1)
    touch('touchmove', line, [[200, 600 - OPEN_TRAVEL * 0.6]])
    touch('touchend', line, [])
    settle()
    expect(r.location()).toBe('/')
  })

  test('dragging up in Waveboard Read still scrolls the text', () => {
    const r = renderAt('/work/waveboard/read')
    settle()
    const read = r.container.querySelector(
      '[data-stage="waveboard"] [data-phase="read"] p'
    )!
    const moves = drag(read, [200, 600], [200, 200])
    expect(moves.some((m) => m.defaultPrevented)).toBe(false)
    settle()
    expect(r.location()).toBe('/work/waveboard/read')
  })

  test('kbui, opened by dragging up, does not close on an upward drag', () => {
    const r = renderAt('/work/kbui')
    settle()
    drag(kbuiLine(r.container), [200, 600], [200, 600 - OPEN_TRAVEL * 0.6])
    settle()
    expect(r.location()).toBe('/work/kbui')
  })
})

describe('sliding the eclipse open', () => {
  test('dragging the disc down opens the first field', () => {
    const r = renderAt('/')
    settle()
    openDown(plate(r.container), 0.5)
    settle()
    expect(r.location()).toBe('/work/waveboard')
    expect(document.activeElement).toBe(
      r.container.querySelector('[data-part="back"]')
    )
  })

  test('dragging the disc up opens the second field', () => {
    const r = renderAt('/')
    settle()
    drag(plate(r.container), [195, 600], [195, 600 - OPEN_TRAVEL * 0.5])
    settle()
    expect(r.location()).toBe('/work/kbui')
  })

  test('the field opens with the finger', () => {
    const r = renderAt('/')
    settle()
    const rest = discAt(r.container)
    openDown(plate(r.container), 0.5, false)
    settle(16)
    const open = stageOpen(r.container, 'waveboard')
    expect(open).toBeGreaterThan(0.4)
    expect(open).toBeLessThan(0.6)
    const moved = discAt(r.container).y - rest.y
    expect(Math.abs(moved - 0.5 * OPEN_TRAVEL)).toBeLessThan(0.1 * OPEN_TRAVEL)
  })

  test('the release starts where the finger lifted, not at the last frame', () => {
    const r = renderAt('/')
    settle()
    // The lift follows the last move with no frame between them.
    openDown(plate(r.container), 0.5)
    expect(stageOpen(r.container, 'waveboard')).toBeCloseTo(0.5, 2)
  })

  test('sideways movement drifts the disc with resistance', () => {
    const r = renderAt('/')
    settle()
    const rest = discAt(r.container)
    drag(plate(r.container), [195, 300], [255, 300 + 0.3 * OPEN_TRAVEL], {
      lift: false,
    })
    settle(16)
    const drift = discAt(r.container).x - rest.x
    expect(drift).toBeCloseTo(rubberBand(60, 0.25 * 253.5), 0)
    expect(drift).toBeLessThan(0.2 * 60)
  })

  test('a short slow open springs back', () => {
    const r = renderAt('/')
    settle()
    const rest = discAt(r.container)
    drag(plate(r.container), [195, 300], [215, 360], { ms: 600 })
    expect(r.location()).toBe('/')
    settle()
    expect(stageOpen(r.container, 'waveboard')).toBe(0)
    expect(discAt(r.container)).toEqual(rest)
  })

  test('a backward flick cancels at the finger speed', () => {
    // Both release at 0.3; only the flick carries speed back toward 0.
    const after = (flick: boolean) => {
      const r = renderAt('/')
      settle()
      const p = plate(r.container)
      openDown(p, flick ? 0.4 : 0.3, false)
      if (flick)
        for (const share of [0.37, 0.33, 0.3]) {
          settle(16)
          touch('touchmove', p, [[195, 300 + OPEN_TRAVEL * share]])
        }
      settle(flick ? 16 : 300)
      expect(stageOpen(r.container, 'waveboard')).toBeCloseTo(0.3, 2)
      touch('touchend', p, [])
      settle(32)
      const open = stageOpen(r.container, 'waveboard')
      settle()
      expect(r.location()).toBe('/')
      cleanup()
      return open
    }
    expect(after(true)).toBeLessThan(after(false) - 0.02)
  })

  test('reversing past the start hands the slide to the other field in one touch', () => {
    const r = renderAt('/')
    settle()
    const rest = discAt(r.container)
    const p = plate(r.container)
    const y0 = 450
    // Down 0.3, back up through the start to 0.45 the other way, without a lift.
    const path = [
      ...Array.from({ length: 10 }, (_, i) => 0.03 * (i + 1)),
      ...Array.from({ length: 25 }, (_, i) => 0.3 - 0.03 * (i + 1)),
    ]
    touch('touchstart', p, [[195, y0]])
    for (const share of path) {
      settle(16)
      const y = y0 + OPEN_TRAVEL * share
      touch('touchmove', p, [[195, y]])
      settle(16)
      // The disc stays with the finger through the turn: no stall at rest.
      expect(Math.abs(discAt(r.container).y - rest.y - (y - y0))).toBeLessThan(
        0.06 * OPEN_TRAVEL
      )
    }
    expect(stageOpen(r.container, 'waveboard')).toBe(0)
    expect(stageOpen(r.container, 'kbui')).toBeGreaterThan(0.35)
    touch('touchend', p, [])
    settle()
    expect(r.location()).toBe('/work/kbui')
  })

  test('dragging back past where a grabbed field started closes it with the finger', () => {
    const r = renderAt('/work/waveboard')
    settle()
    drag(waveLine(r.container), [200, 200], [200, 320], { ms: 80, steps: 8 })
    settle(150)
    const open = stageOpen(r.container, 'waveboard')
    expect(open).toBeGreaterThan(0.1)
    const p = plate(r.container)
    touch('touchstart', p, [[195, 300]])
    touch('touchmove', p, [[195, 312]])
    settle(16)
    touch('touchmove', p, [[195, 276]])
    settle(32)
    expect(stageOpen(r.container, 'waveboard')).toBeCloseTo(
      open - 24 / OPEN_TRAVEL,
      2
    )
  })

  test('reopening a field while it closes grabs it where it is', () => {
    const r = renderAt('/work/waveboard')
    settle()
    drag(waveLine(r.container), [200, 200], [200, 320], { ms: 80, steps: 8 })
    expect(r.location()).toBe('/')
    settle(150)
    const open = stageOpen(r.container, 'waveboard')
    const disc = discAt(r.container).y
    expect(open).toBeGreaterThan(0.1)
    const p = plate(r.container)
    touch('touchstart', p, [[195, 300]])
    touch('touchmove', p, [[195, 312]])
    settle(32)
    expect(stageOpen(r.container, 'waveboard')).toBeCloseTo(
      open + 12 / OPEN_TRAVEL,
      2
    )
    // With the finger, not against it; the focus peek's lean also eases off.
    const moved = discAt(r.container).y - disc
    expect(moved).toBeGreaterThan(0)
    expect(moved).toBeLessThan(24)
  })

  test('closing a field while it opens grabs it where it is', () => {
    const r = renderAt('/')
    settle()
    fireEvent.click(r.container.querySelector('[data-field="waveboard"]')!)
    settle(150)
    const open = stageOpen(r.container, 'waveboard')
    const disc = discAt(r.container).y
    expect(open).toBeGreaterThan(0.1)
    expect(open).toBeLessThan(0.9)
    const line = waveLine(r.container)
    touch('touchstart', line, [[200, 200]])
    touch('touchmove', line, [[200, 212]])
    settle(32)
    expect(stageOpen(r.container, 'waveboard')).toBeCloseTo(
      open - 12 / CLOSE_TRAVEL,
      2
    )
    expect(Math.abs(discAt(r.container).y - disc)).toBeLessThan(30)
  })

  test('a committed open holds until the route arrives, then lets go', () => {
    const r = renderAt('/')
    settle()
    const p = plate(r.container)
    drag(p, [195, 300], [195, 420], { ms: 80, steps: 8 })
    const seen = [stageOpen(r.container, 'waveboard')]
    for (let i = 0; i < 120; i++) {
      settle(16)
      seen.push(stageOpen(r.container, 'waveboard'))
    }
    seen.slice(1).forEach((o, i) => expect(o).toBeGreaterThanOrEqual(seen[i]))
    expect(seen.at(-1)).toBe(1)
    expect(r.location()).toBe('/work/waveboard')
    drag(waveLine(r.container), [200, 200], [200, 200 + CLOSE_TRAVEL * 0.6])
    settle()
    expect(r.location()).toBe('/')
  })

  test('a route change mid-drag drops the open', () => {
    const r = renderAt('/work/kbui')
    settle()
    fireEvent.click(screen.getByRole('link', { name: 'Back to home' }))
    settle()
    expect(r.location()).toBe('/')
    const restX = discAt(r.container).x
    const p = plate(r.container)
    drag(p, [195, 300], [235, 300 + OPEN_TRAVEL * 0.4], { lift: false })
    settle(16)
    expect(discAt(r.container).x).toBeGreaterThan(restX + 1)
    act(() => r.go(-1))
    const after = touch('touchmove', p, [[195, 300 + OPEN_TRAVEL * 0.6]])
    expect(after.defaultPrevented).toBe(false)
    touch('touchend', p, [])
    settle()
    expect(r.location()).toBe('/work/kbui')
    expect(stageOpen(r.container, 'waveboard')).toBe(0)
    expect(stageOpen(r.container, 'kbui')).toBe(1)
    expect(discAt(r.container).x).toBeCloseTo(restX, 1)
  })

  test('a touch on an inert closed stage starts no open drag', () => {
    const r = renderAt('/')
    settle()
    const moves = openDown(kbuiLine(r.container), 0.5)
    expect(moves.some((m) => m.defaultPrevented)).toBe(false)
    settle()
    expect(r.location()).toBe('/')
  })

  test('the bio toggle and contact links start no open drag', () => {
    const r = renderAt('/')
    settle()
    for (const handle of [
      r.container.querySelector('[data-part="line"] a')!,
      r.container.querySelector('[data-part="rim"] a')!,
    ]) {
      const moves = openDown(handle, 0.5)
      expect(moves.some((m) => m.defaultPrevented)).toBe(false)
    }
    settle()
    expect(r.location()).toBe('/')
  })

  test('reduced motion: an open drag snaps on release', () => {
    stubReducedMotion(true)
    const r = renderAt('/')
    settle()
    const p = plate(r.container)
    openDown(p, 0.5, false)
    settle(16)
    expect(stageOpen(r.container, 'waveboard')).toBe(0)
    touch('touchend', p, [])
    settle(16)
    expect(stageOpen(r.container, 'waveboard')).toBe(1)
    expect(r.location()).toBe('/work/waveboard')
  })

  test('a drag that starts on a field opens by direction, not by the field touched', () => {
    const r = renderAt('/')
    settle()
    const kbui = r.container.querySelector('[data-field="kbui"]')!
    openDown(kbui, 0.5)
    fireEvent.click(kbui)
    expect(r.location()).toBe('/work/waveboard')
  })

  test.each(['a second finger', 'a resize'])(
    '%s cancels an open drag',
    (interruption) => {
      const r = renderAt('/')
      settle()
      const rest = discAt(r.container)
      const p = plate(r.container)
      openDown(p, 0.4, false)
      const y = 300 + OPEN_TRAVEL * 0.4
      if (interruption === 'a resize') fireEvent(window, new Event('resize'))
      else
        touch('touchmove', p, [
          [195, y],
          [260, 500],
        ])
      touch('touchend', p, [])
      settle()
      expect(r.location()).toBe('/')
      expect(stageOpen(r.container, 'waveboard')).toBe(0)
      expect(discAt(r.container)).toEqual(rest)
    }
  )

  test('a held open drag keeps the other field still', () => {
    const r = renderAt('/')
    // The first wink (14 s beat) has settled by 19 s.
    settle(19000)
    openDown(plate(r.container), 0.4, false)
    settle(100)
    const kbui = r.container.querySelector('[data-field="kbui"] path')!
    const held = kbui.getAttribute('d')
    // Spans the 21 s beat, which winks kbui on an idle stage.
    const seen = new Set<string | null>()
    for (let i = 0; i < 80; i++) {
      settle(100)
      seen.add(kbui.getAttribute('d'))
    }
    expect([...seen]).toEqual([held])
  })

  test('a pressed field lets go of its peek under an open drag', () => {
    const held = (press: boolean) => {
      const r = renderAt('/')
      settle()
      const kbui = r.container.querySelector('[data-field="kbui"]')!
      if (press) fireEvent.pointerDown(kbui, { pointerType: 'touch' })
      openDown(kbui, 0.4, false)
      settle(1000)
      const d = kbui.querySelector('path')!.getAttribute('d')
      cleanup()
      return d
    }
    expect(held(true)).toBe(held(false))
  })

  test('on a wide screen, dragging right opens the first field', () => {
    stubViewport(1280, 800)
    const r = renderAt('/')
    settle()
    drag(plate(r.container), [640, 400], [640 + 0.5 * 843.36, 400])
    settle()
    expect(r.location()).toBe('/work/waveboard')
  })
})
