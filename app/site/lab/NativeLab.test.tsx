import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { useRef } from 'react'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { vi } from 'vitest'
import type { ScrubSink } from '@app/eclipse/scrub'
import { renderPage } from '@app/entry-server'
import { pageMeta } from '@app/site/meta'
import { stubReducedMotion, stubViewport } from '@app/site/eclipse/test-site'
import { useTouchGesture } from '@app/site/eclipse/useTouchGesture'
import { isTouchLabEnabled, TOUCH_LAB_PATH } from './lab-gate'
import { parseMode } from './mode'
import { NativeLab } from './NativeLab'
import type { Trace } from './recorder'

beforeEach(() => {
  vi.useFakeTimers()
  // Only the 60 ms fallback timer drives springs, so time is fully ours.
  vi.stubGlobal('requestAnimationFrame', () => 0)
  stubReducedMotion(false)
  stubViewport(390, 844)
  window.history.replaceState(null, '', '/__touch-lab')
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

type Point = [number, number]

const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })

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

function drag(target: Element, from: Point, to: Point, ms: number, steps = 12) {
  touch('touchstart', target, [from])
  for (let i = 1; i <= steps; i++) {
    wait(ms / steps)
    const t = i / steps
    touch('touchmove', target, [
      [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t],
    ])
  }
  wait(8)
  touch('touchend', target, [])
}

function pointer(
  type: string,
  target: EventTarget,
  [x, y]: Point,
  pointerType = 'touch'
) {
  const event = new PointerEvent(type, {
    clientX: x,
    clientY: y,
    bubbles: true,
    cancelable: true,
    button: 0,
    pointerType,
  })
  // jsdom's shim has no pointerId or isPrimary.
  Object.defineProperty(event, 'pointerId', { value: 1 })
  Object.defineProperty(event, 'isPrimary', { value: true })
  act(() => {
    target.dispatchEvent(event)
  })
}

function pointerDrag(target: Element, from: Point, to: Point, ms: number) {
  pointer('pointerdown', target, from)
  const steps = 10
  for (let i = 1; i <= steps; i++) {
    wait(ms / steps)
    const t = i / steps
    pointer('pointermove', target, [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
    ])
  }
  wait(8)
  pointer('pointerup', target, to)
}

const bench = (id: string) =>
  document.querySelector<HTMLElement>(`[data-bench='${id}']`)!

const lab = (selector: string) =>
  document.querySelector<HTMLElement>(`[data-lab='${selector}']`)!

function renderLab(mode?: string) {
  if (mode) window.history.replaceState(null, '', `/__touch-lab?mode=${mode}`)
  return render(<NativeLab />)
}

test('the lab stays 404 by default (even under Vitest DEV) and opens only when VITE_TOUCH_LAB=1', () => {
  if (process.env.VITE_TOUCH_LAB !== '1') {
    expect(isTouchLabEnabled()).toBe(false)
  }
  vi.stubEnv('VITE_TOUCH_LAB', '')
  expect(isTouchLabEnabled()).toBe(false)
  expect(isTouchLabEnabled('1')).toBe(true)
  expect(pageMeta(TOUCH_LAB_PATH).status).toBe(404)
  expect(renderPage(TOUCH_LAB_PATH).status).toBe(404)

  vi.stubEnv('VITE_TOUCH_LAB', '1')
  expect(pageMeta(TOUCH_LAB_PATH)).toMatchObject({
    status: 200,
    title: 'Native interaction lab · Khallil Bailey',
  })
  const opened = renderPage(TOUCH_LAB_PATH)
  expect(opened.status).toBe(200)
  expect(opened.html).toContain('data-lab="page"')
})

test('useTouchGesture still takes a 3-method ScrubSink and imports nothing from useMotion or sceneMotion', () => {
  const source = readFileSync(
    resolve(process.cwd(), 'app/site/eclipse/useTouchGesture.ts'),
    'utf8'
  )
  expect(source).not.toMatch(/useMotion|sceneMotion/)
  let holding = false
  const moves: number[] = []
  const sink: ScrubSink = {
    active: () => holding,
    move: (p) => moves.push(p),
    end: () => {
      holding = false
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
  wait(20)
  touch('touchmove', el, [[140, 100]])
  wait(20)
  touch('touchend', el, [])
  expect(moves).toEqual([0.6])
})

describe('mode toggle', () => {
  test('defaults to Engine, reads ?mode= after mount and writes it back', () => {
    expect(parseMode('')).toBe('engine')
    expect(parseMode('?mode=nope')).toBe('engine')
    expect(parseMode('?mode=platform')).toBe('platform')

    renderLab('stock')
    expect(screen.getByRole('radio', { name: 'Stock' })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: 'Best CSS' }))
    expect(screen.getByRole('radio', { name: 'Best CSS' })).toBeChecked()
    expect(window.location.search).toBe('?mode=platform')
    expect(bench('press').querySelector('[data-lab=feel]')).toHaveTextContent(
      'CSS fixes the flash'
    )
  })

  test('no blocking touchmove listener lands on the document or window', () => {
    const spies = [document, window].map((t) => vi.spyOn(t, 'addEventListener'))
    renderLab()
    for (const spy of spies) {
      const blocking = spy.mock.calls.filter(
        ([type, , opts]) =>
          type === 'touchmove' &&
          !(typeof opts === 'object' && opts?.passive === true)
      )
      expect(blocking).toEqual([])
    }
  })
})

describe('bench: press', () => {
  const status = () => lab('press-status')

  test('engine: a touch press activates on lift once, ignoring the click echo', () => {
    renderLab()
    const button = screen.getByRole('button', { name: 'Press me' })
    pointer('pointerdown', button, [10, 10])
    expect(button).toHaveAttribute('data-pressed', 'true')
    pointer('pointerup', window, [10, 10])
    fireEvent.click(button)
    expect(status()).toHaveTextContent('Activated 1 · last: activated')
    expect(button).toHaveAttribute('data-pressed', 'false')
  })

  test('engine: sliding past the margin cancels, sliding back re-presses', () => {
    renderLab()
    const button = screen.getByRole('button', { name: 'Press me' })
    pointer('pointerdown', button, [10, 10])
    pointer('pointermove', window, [60, 10]) // inside the 70 px margin
    expect(button).toHaveAttribute('data-pressed', 'true')
    pointer('pointermove', window, [200, 10])
    expect(button).toHaveAttribute('data-pressed', 'false')
    pointer('pointerup', window, [200, 10])
    expect(status()).toHaveTextContent('Activated 0 · last: slid off')

    wait(700)
    pointer('pointerdown', button, [10, 10])
    pointer('pointermove', window, [200, 10])
    pointer('pointermove', window, [20, 10])
    expect(button).toHaveAttribute('data-pressed', 'true')
    pointer('pointerup', window, [20, 10])
    expect(status()).toHaveTextContent('Activated 1 · last: activated')
  })

  test('engine: a scroll that takes the touch cancels without activating', () => {
    renderLab()
    const button = screen.getByRole('button', { name: 'Press me' })
    pointer('pointerdown', button, [10, 10])
    pointer('pointercancel', window, [10, 40])
    expect(status()).toHaveTextContent(
      'Activated 0 · last: scroll took the touch'
    )
  })

  test('keyboard and mouse still activate through click in every mode', () => {
    for (const mode of ['stock', 'platform', 'engine']) {
      cleanup()
      renderLab(mode)
      fireEvent.click(screen.getByRole('button', { name: 'Press me' }))
      expect(status()).toHaveTextContent('Activated 1')
    }
  })
})

describe('bench: sheet', () => {
  function openSheet(mode?: string) {
    renderLab(mode)
    fireEvent.click(lab('sheet-open'))
    wait(2000)
    return screen.getByRole('dialog', { name: 'Places sheet' })
  }
  const firstRow = () => lab('sheet-list').querySelector('li')!

  test('engine: arrives at Peek; a short fast flick projects to Half', () => {
    const sheet = openSheet()
    expect(sheet).toHaveAttribute('data-detent', 'Peek')
    drag(firstRow(), [200, 700], [200, 600], 60)
    expect(sheet).toHaveAttribute('data-detent', 'Half')
  })

  test('engine: the same distance dragged slowly settles back on Peek', () => {
    const sheet = openSheet()
    drag(firstRow(), [200, 700], [200, 600], 900)
    wait(200)
    expect(sheet).toHaveAttribute('data-detent', 'Peek')
  })

  test('engine: at Full the list scrolls, and a pull at its top drags the sheet', () => {
    const sheet = openSheet()
    fireEvent.click(screen.getByRole('button', { name: 'Full' }))
    wait(2000)
    const list = lab('sheet-list')
    expect(list).toHaveAttribute('data-scroll', 'on')

    list.scrollTop = 120
    touch('touchstart', firstRow(), [[200, 300]])
    wait(16)
    const scrolled = touch('touchmove', firstRow(), [[200, 360]])
    touch('touchend', firstRow(), [])
    expect(scrolled.defaultPrevented).toBe(false)

    list.scrollTop = 0
    drag(firstRow(), [200, 300], [200, 500], 120)
    expect(sheet).not.toHaveAttribute('data-detent', 'Full')
  })

  test('engine: the list unlocks only once the sheet rests at Full', () => {
    openSheet()
    fireEvent.click(screen.getByRole('button', { name: 'Full' }))
    wait(120)
    // Still flying: a touch on the list must catch the sheet, not scroll.
    expect(lab('sheet-list')).toHaveAttribute('data-scroll', 'locked')
    wait(2000)
    expect(lab('sheet-list')).toHaveAttribute('data-scroll', 'on')
    // An upward drag scrolls the list; a pull down at its top takes the sheet.
    drag(firstRow(), [200, 500], [200, 300], 80)
    expect(lab('sheet-list')).toHaveAttribute('data-scroll', 'on')
    drag(firstRow(), [200, 300], [200, 500], 80)
    expect(lab('sheet-list')).toHaveAttribute('data-scroll', 'locked')
  })

  test('Escape closes the sheet and returns focus to its opener', () => {
    openSheet()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(lab('sheet-open')).toHaveFocus()
  })

  test('Best CSS builds a scroll-snap sheet with a stop per detent', () => {
    openSheet('platform')
    expect(lab('sheet-layer')).toHaveClass('lab-sheet-snap')
    expect(document.querySelectorAll('.lab-sheet-snap-point')).toHaveLength(3)
  })
})

describe('bench: corner throw', () => {
  const tile = () => lab('throw-tile')

  test('arrow keys move the tile between corners', () => {
    renderLab()
    expect(tile()).toHaveAttribute('data-corner', 'bottom right')
    fireEvent.keyDown(tile(), { key: 'ArrowUp' })
    fireEvent.keyDown(tile(), { key: 'ArrowLeft' })
    expect(tile()).toHaveAttribute('data-corner', 'top left')
  })

  test('engine: a flick lands in the corner it aims at', () => {
    renderLab()
    pointerDrag(tile(), [300, 400], [200, 300], 50)
    expect(tile()).toHaveAttribute('data-corner', 'top left')
  })

  test('engine: the same path dragged slowly lands on the nearest corner', () => {
    renderLab()
    pointerDrag(tile(), [300, 400], [200, 300], 1000)
    expect(tile()).toHaveAttribute('data-corner', 'bottom right')
  })

  test('stock ignores release speed: the flick lands on the nearest corner', () => {
    renderLab('stock')
    pointerDrag(tile(), [300, 400], [200, 300], 50)
    expect(tile()).toHaveAttribute('data-corner', 'bottom right')
  })
})

describe('bench: swipe to archive', () => {
  const face = (i: number) =>
    document.querySelector<HTMLElement>(`[data-face='${i}']`)!
  const offset = (i: number) => {
    const m = /translate3d\(([-\d.]+)px/.exec(face(i).style.transform)
    return m ? 0 - Number(m[1]) : 0
  }

  test('engine: a short slow swipe settles closed, a longer one opens to the action', () => {
    renderLab()
    drag(face(0), [300, 20], [270, 20], 600)
    wait(1500)
    expect(offset(0)).toBe(0)
    drag(face(0), [300, 20], [230, 20], 600)
    wait(1500)
    expect(offset(0)).toBe(88)
  })

  test('engine: crossing the threshold arms, pulling back disarms before lift', () => {
    renderLab()
    const action = face(1).parentElement!.querySelector('.lab-swipe-action')!
    touch('touchstart', face(1), [[350, 80]])
    for (const x of [330, 300, 250, 200, 140]) {
      wait(30)
      touch('touchmove', face(1), [[x, 80]])
    }
    expect(action).toHaveAttribute('data-armed', 'true')
    for (const x of [200, 260, 300]) {
      wait(30)
      touch('touchmove', face(1), [[x, 80]])
    }
    expect(action).toHaveAttribute('data-armed', 'false')
    wait(200)
    touch('touchend', face(1), [])
    wait(1500)
    expect(face(1)).toBeInTheDocument()
  })

  test('engine: an armed lift archives the row and Undo brings it back', () => {
    renderLab()
    drag(face(2), [350, 140], [120, 140], 300)
    wait(2000)
    expect(lab('swipe-status')).toHaveTextContent(
      'Archived “Your build passed”'
    )
    expect(document.querySelector("[data-face='2']")).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(face(2)).toBeInTheDocument()
    expect(offset(2)).toBe(0)
  })

  test('engine: vertical drags and back-edge touches leave rows alone', () => {
    renderLab()
    drag(face(0), [200, 20], [210, 200], 300)
    drag(face(3), [10, 20], [-80, 20], 300)
    wait(1500)
    expect(offset(0)).toBe(0)
    expect(offset(3)).toBe(0)
  })

  test('engine: focusing Archive reveals it for keyboard users', () => {
    renderLab()
    const archive = bench('swipe').querySelectorAll('button')[0]
    act(() => archive.focus())
    wait(1500)
    expect(offset(0)).toBe(88)
  })
})

describe('bench: card morph', () => {
  const panel = () => lab('morph-panel')

  test('engine: opens to fullscreen, Escape flies it back and refocuses the card', () => {
    renderLab()
    fireEvent.click(lab('morph-card-0'))
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
    wait(2000)
    expect(panel()).toHaveAttribute('data-progress', '1.000')
    fireEvent.keyDown(window, { key: 'Escape' })
    wait(2000)
    expect(screen.queryByRole('dialog', { name: 'Night ferry' })).toBeNull()
    expect(lab('morph-card-0')).toHaveFocus()
  })

  test('engine: a small slow pull scrubs and springs back open', () => {
    renderLab()
    fireEvent.click(lab('morph-card-1'))
    wait(2000)
    pointer('pointerdown', panel(), [200, 300])
    wait(100)
    pointer('pointermove', panel(), [200, 360])
    expect(panel().style.transform).toMatch(/scale\(0\.9[0-9]+\)/)
    wait(400)
    pointer('pointerup', panel(), [200, 360])
    wait(2000)
    expect(panel()).toHaveAttribute('data-state', 'open')
  })

  test('engine: a downward flick closes it', () => {
    renderLab()
    fireEvent.click(lab('morph-card-2'))
    wait(2000)
    pointerDrag(panel(), [200, 300], [210, 420], 60)
    wait(2000)
    expect(screen.queryByRole('dialog', { name: 'Glasshouse' })).toBeNull()
  })

  test('stock opens and closes with the button only', () => {
    renderLab('stock')
    fireEvent.click(lab('morph-card-3'))
    expect(
      screen.getByRole('dialog', { name: 'Late train' })
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog', { name: 'Late train' })).toBeNull()
  })
})

describe('trace recorder', () => {
  const recordButton = () =>
    within(bench('throw')).getByRole('button', { name: /Record|Stop/ })

  test('records a throw: frames, the drag, and none of its own taps', () => {
    const queue: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      queue.push(cb)
      return queue.length
    })
    const flush = () =>
      act(() => {
        for (const cb of queue.splice(0)) cb(performance.now())
      })
    renderLab()
    fireEvent.click(recordButton())
    const stop = recordButton()
    expect(stop).toHaveAccessibleName('Stop')
    expect(stop).toHaveAttribute('aria-pressed', 'true')

    flush()
    pointerDrag(lab('throw-tile'), [300, 400], [200, 300], 50)
    flush()
    pointer('pointerdown', stop, [10, 10])
    pointer('pointerup', stop, [10, 10])
    fireEvent.click(stop)

    const traces = (window as Window & { __labTraces?: Trace[] }).__labTraces!
    const trace = traces[traces.length - 1]
    expect(trace.meta).toMatchObject({ bench: 'throw', mode: 'engine' })
    expect(trace.frames.length).toBeGreaterThan(1)
    expect(trace.frames[0].rects.tile).toHaveLength(1)
    const types = trace.events.map((e) => e.type)
    expect(types[0]).toBe('pointerdown')
    expect(types.filter((t) => t === 'pointerup')).toHaveLength(1)
    expect(within(bench('throw')).getByRole('status')).toHaveTextContent(
      /frames/
    )
  })

  test('switching mode stops and clears a recording', () => {
    renderLab()
    fireEvent.click(recordButton())
    fireEvent.click(screen.getByRole('radio', { name: 'Stock' }))
    expect(recordButton()).toHaveAccessibleName('Record')
    expect(recordButton()).toHaveAttribute('aria-pressed', 'false')
    expect(within(bench('throw')).queryByRole('status')).toBeNull()
  })
})
