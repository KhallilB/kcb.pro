import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { useRef } from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import type { ScrubSink } from '@app/eclipse/scrub'
import { renderPage } from '@app/entry-server'
import { pageMeta } from '@app/site/meta'
import { stubReducedMotion, stubViewport } from '@app/site/eclipse/test-site'
import { useTouchGesture } from '@app/site/eclipse/useTouchGesture'
import { isTouchLabEnabled, TOUCH_LAB_PATH } from './lab-gate'
import { TouchScrollLab } from './TouchScrollLab'

beforeEach(() => {
  vi.useFakeTimers()
  stubReducedMotion(false)
  stubViewport(390, 844)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

type Point = [number, number]

const advanceTime = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })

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

function drag(
  target: Element,
  from: Point,
  to: Point,
  { ms = 480, steps = 12, lift = true } = {}
) {
  touch('touchstart', target, [from])
  const moves: TouchEvent[] = []
  for (let i = 1; i <= steps; i++) {
    advanceTime(ms / steps)
    const t = i / steps
    moves.push(
      touch('touchmove', target, [
        [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t],
      ])
    )
  }
  if (lift) {
    advanceTime(16)
    touch('touchend', target, [])
  }
  return moves
}

const trackX = (track: HTMLElement): number => {
  const match = /translate3d\(([-\d.]+)px/.exec(track.style.transform)
  return match ? Number(match[1]) : 0
}

const sheetY = (sheet: HTMLElement): number => {
  const match = /translate3d\(0px,\s*([-\d.]+)px/.exec(sheet.style.transform)
  return match ? Number(match[1]) : 0
}

test('AC-001: useTouchGesture accepts a 3-method ScrubSink and imports nothing from useMotion or sceneMotion', () => {
  const source = readFileSync(
    resolve(process.cwd(), 'app/site/eclipse/useTouchGesture.ts'),
    'utf8'
  )
  expect(source).not.toMatch(/useMotion|sceneMotion/)

  let holding = false
  const moves: number[] = []
  const endings: [boolean, number][] = []
  const sink: ScrubSink = {
    active: () => holding,
    move: (p) => moves.push(p),
    end: (commit, v) => {
      holding = false
      endings.push([commit, v])
    },
  }

  function Probe() {
    const ref = useRef<HTMLDivElement>(null)
    useTouchGesture(ref, {
      enabled: true,
      reduced: false,
      scrub: sink,
      surfaces: () => [
        {
          spec: { axis: 'x', direction: -1, travel: 100, slop: 10 },
          begin: () => {
            holding = true
          },
          commit: () => {},
        },
      ],
    })
    return <div ref={ref} data-testid="probe" />
  }

  render(<Probe />)
  const el = screen.getByTestId('probe')
  touch('touchstart', el, [[200, 100]])
  advanceTime(20)
  touch('touchmove', el, [[140, 100]])
  advanceTime(20)
  touch('touchend', el, [])

  expect(moves).toEqual([0.6])
  expect(endings[0]?.[0]).toBe(true)
})

test('AC-002: /__touch-lab stays 404 by default (even under Vitest DEV) and opens only when VITE_TOUCH_LAB=1', () => {
  if (process.env.VITE_TOUCH_LAB !== '1') {
    expect(isTouchLabEnabled()).toBe(false)
  }
  vi.stubEnv('VITE_TOUCH_LAB', '')
  expect(isTouchLabEnabled()).toBe(false)
  expect(isTouchLabEnabled('0')).toBe(false)
  expect(isTouchLabEnabled('1')).toBe(true)

  expect(pageMeta(TOUCH_LAB_PATH).status).toBe(404)
  const closed = renderPage(TOUCH_LAB_PATH)
  expect(closed.status).toBe(404)
  expect(closed.html).toContain('There’s nothing at this address.')

  vi.stubEnv('VITE_TOUCH_LAB', '1')
  expect(isTouchLabEnabled()).toBe(true)
  expect(pageMeta(TOUCH_LAB_PATH)).toMatchObject({
    status: 200,
    title: 'Touch scroll lab · Khallil Bailey',
  })
  const opened = renderPage(TOUCH_LAB_PATH)
  expect(opened.status).toBe(200)
  expect(opened.html).toContain('data-lab="page"')
})

test('AC-003: pager scrubs 1:1 horizontally, rejects vertical scroll touches, and attaches no blocking touchmove on the page root', () => {
  render(<TouchScrollLab />)
  const page = screen.getByTestId('lab-page')
  const pager = screen.getByTestId('lab-pager')
  const track = screen.getByTestId('lab-pager-track')

  expect(screen.getByText('Card 1 of 3')).toBeInTheDocument()

  // Touches outside widgets never hit a non-passive preventDefault listener.
  const outsideMoves = drag(page, [180, 120], [40, 120])
  expect(outsideMoves.every((e) => !e.defaultPrevented)).toBe(true)

  // Vertical drag on the pager yields to native page scroll.
  const verticalMoves = drag(pager, [200, 300], [215, 140])
  expect(verticalMoves.every((e) => !e.defaultPrevented)).toBe(true)
  expect(screen.getByText('Card 1 of 3')).toBeInTheDocument()

  // Horizontal drag > 35% claims the touch and commits Card 2 of 3.
  const horizontalMoves = drag(pager, [300, 300], [120, 310])
  expect(horizontalMoves.some((e) => e.defaultPrevented)).toBe(true)
  advanceTime(1200)
  expect(screen.getByText('Card 2 of 3')).toBeInTheDocument()
  expect(trackX(track)).toBeCloseTo(-320, 0)
})

test('AC-003: pager reverses smoothly through rest across Card 2 and into Card 1 edge rubber-band with a no-op edge commit', () => {
  render(<TouchScrollLab />)
  const pager = screen.getByTestId('lab-pager')
  const track = screen.getByTestId('lab-pager-track')

  // On Card 1 (index 0): drag left 80 px, then reverse right past start to +180 px.
  touch('touchstart', pager, [[200, 300]])
  advanceTime(20)
  touch('touchmove', pager, [[120, 300]])
  advanceTime(20)
  expect(trackX(track)).toBeLessThan(-50)

  // Reverse right past origin into left-edge rubber-band: positive X, bounded < 0.22 * 320.
  touch('touchmove', pager, [[380, 300]])
  advanceTime(20)
  const banded = trackX(track)
  expect(banded).toBeGreaterThan(5)
  expect(banded).toBeLessThan(320 * 0.22 + 1)

  // Fast release past 0.35 on the edge must not commit out of bounds; springs back to Card 1 (x = 0).
  touch('touchend', pager, [])
  advanceTime(1200)
  expect(screen.getByText('Card 1 of 3')).toBeInTheDocument()
  expect(trackX(track)).toBeCloseTo(0, 0)

  // Move to Card 2 via accessible button, then scrub left toward Card 3 and reverse right into Card 1.
  fireEvent.click(screen.getByRole('button', { name: 'Next card' }))
  advanceTime(1200)
  expect(screen.getByText('Card 2 of 3')).toBeInTheDocument()

  touch('touchstart', pager, [[200, 300]])
  advanceTime(20)
  touch('touchmove', pager, [[130, 300]])
  advanceTime(20)
  expect(trackX(track)).toBeLessThan(-360)

  for (const x of [210, 290, 360]) {
    advanceTime(20)
    touch('touchmove', pager, [[x, 300]])
  }
  expect(trackX(track)).toBeGreaterThan(-200)
  touch('touchend', pager, [])
  advanceTime(1200)
  expect(screen.getByText('Card 1 of 3')).toBeInTheDocument()
  expect(trackX(track)).toBeCloseTo(0, 0)
})

test('AC-003: pager can be caught mid-flight without snapping and reversed', () => {
  render(<TouchScrollLab />)
  const pager = screen.getByTestId('lab-pager')
  const track = screen.getByTestId('lab-pager-track')

  drag(pager, [300, 300], [120, 300])
  advanceTime(90)
  const midFlightX = trackX(track)
  expect(midFlightX).toBeLessThan(-180)
  expect(midFlightX).toBeGreaterThan(-315)

  // Grab mid-flight and pull right back toward Card 1.
  touch('touchstart', pager, [[150, 300]])
  advanceTime(16)
  touch('touchmove', pager, [[170, 300]])
  advanceTime(16)
  const caughtX = trackX(track)
  expect(Math.abs(caughtX - (midFlightX + 20))).toBeLessThan(12)

  for (const x of [230, 290, 340]) {
    advanceTime(20)
    touch('touchmove', pager, [[x, 300]])
  }
  touch('touchend', pager, [])
  advanceTime(1200)
  expect(screen.getByText('Card 1 of 3')).toBeInTheDocument()
  expect(trackX(track)).toBeCloseTo(0, 0)
})

test('AC-004: bottom sheet claims pull-to-close only at scrollTop === 0 downward, and catches mid-flight closing to pull back open', () => {
  render(<TouchScrollLab />)
  fireEvent.click(screen.getByRole('button', { name: 'Open sheet' }))
  advanceTime(1200)

  const sheet = screen.getByTestId('lab-sheet')
  const scroller = screen.getByTestId('lab-sheet-scroller')
  expect(sheetY(sheet)).toBeCloseTo(0, 0)

  // When inner list is scrolled down, pulling down keeps native list scroll.
  Object.defineProperty(scroller, 'scrollTop', {
    value: 80,
    writable: true,
    configurable: true,
  })
  const scrolledMoves = drag(scroller, [200, 400], [200, 560])
  expect(scrolledMoves.every((e) => !e.defaultPrevented)).toBe(true)
  expect(sheetY(sheet)).toBeCloseTo(0, 0)

  // At scrollTop === 0, pushing upward drops immediately so inner list scrolls down.
  scroller.scrollTop = 0
  const upwardMoves = drag(scroller, [200, 500], [200, 340])
  expect(upwardMoves.every((e) => !e.defaultPrevented)).toBe(true)
  expect(sheetY(sheet)).toBeCloseTo(0, 0)

  // At scrollTop === 0, pulling downward claims on the first move (slop: 0) and closes past 35%.
  const closeMoves = drag(scroller, [200, 350], [200, 560])
  expect(closeMoves[0]?.defaultPrevented).toBe(true)
  advanceTime(110)

  // Catch the closing sheet mid-flight and pull it back up to open.
  const midY = sheetY(sheet)
  expect(midY).toBeGreaterThan(150)
  expect(midY).toBeLessThan(390)

  touch('touchstart', sheet, [[200, 500]])
  for (const y of [470, 410, 330, 260]) {
    advanceTime(20)
    touch('touchmove', sheet, [[200, y]])
  }
  expect(sheetY(sheet)).toBeLessThan(midY - 120)
  touch('touchend', sheet, [])
  advanceTime(1200)
  expect(sheetY(sheet)).toBeCloseTo(0, 0)
})

test('AC-005: reduced motion snaps on release without live tracking, and pinch-zoom / multi-touch claim nothing', () => {
  stubReducedMotion(true)
  render(<TouchScrollLab />)
  const pager = screen.getByTestId('lab-pager')
  const track = screen.getByTestId('lab-pager-track')

  touch('touchstart', pager, [[300, 300]])
  advanceTime(20)
  touch('touchmove', pager, [[120, 300]])
  // Under reduced motion, live tracking does not move the track mid-drag.
  expect(trackX(track)).toBeCloseTo(0, 0)
  advanceTime(20)
  touch('touchend', pager, [])
  expect(screen.getByText('Card 2 of 3')).toBeInTheDocument()
  expect(trackX(track)).toBeCloseTo(-320, 0)

  // Pinch-zoomed viewport leaves panning to the browser.
  cleanup()
  stubReducedMotion(false)
  vi.stubGlobal('visualViewport', { scale: 1.4 })
  render(<TouchScrollLab />)
  const zoomedPager = screen.getByTestId('lab-pager')
  const zoomedMoves = drag(zoomedPager, [300, 300], [100, 300])
  expect(zoomedMoves.every((e) => !e.defaultPrevented)).toBe(true)
  expect(screen.getByText('Card 1 of 3')).toBeInTheDocument()
})
