import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { DEFAULT_SLOP, DRIFT, rubberBand } from '@app/eclipse/gesture'
import { follow, release, type ScrubSink } from '@app/eclipse/scrub'
import { advance, spring, TUNING, type Spring } from '@app/eclipse/spring'
import { useReducedMotion } from '@app/site/eclipse/useMotion'
import {
  useTouchGesture,
  type Surface,
} from '@app/site/eclipse/useTouchGesture'
import '@app/styles/touch-lab.css'

const CARDS = ['First card', 'Second card', 'Third card'] as const
const MAX_CARD = CARDS.length - 1
const ROWS = Array.from({ length: 24 }, (_, i) => `Sheet item ${i + 1}`)
const EDGE_LIMIT_SHARE = 0.22
const PAGER_FALLBACK_WIDTH = 320
const SHEET_FALLBACK_HEIGHT = 420

type StepDirection = 1 | -1

interface AxisGrip {
  holding: boolean
  from: number
  dir: StepDirection
  lastProgress: number | null
}

function bandedValue(raw: number, max: number, limitUnits: number): number {
  if (raw < 0) return -rubberBand(-raw, limitUnits)
  if (raw > max) return max + rubberBand(raw - max, limitUnits)
  return raw
}

// Continuous derivative of rubberBand so release velocity never jumps at an edge.
function bandSlope(raw: number, max: number, limitUnits: number): number {
  const over = raw < 0 ? -raw : raw > max ? raw - max : 0
  if (over <= 0 || limitUnits <= 0) return 1
  return DRIFT / (1 + (DRIFT * over) / limitUnits) ** 2
}

function stepTarget(
  from: number,
  dir: StepDirection,
  max: number,
  commit: boolean
): number {
  if (dir === 1) {
    return commit
      ? Math.min(max, Math.floor(from + 1e-4) + 1)
      : Math.max(0, Math.floor(from + 1e-4))
  }
  return commit
    ? Math.max(0, Math.ceil(from - 1e-4) - 1)
    : Math.min(max, Math.ceil(from - 1e-4))
}

export function TouchScrollLab() {
  const reduced = useReducedMotion()
  const reducedRef = useRef(reduced)
  useLayoutEffect(() => {
    reducedRef.current = reduced
  }, [reduced])

  const pagerRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLElement>(null)

  const [cardIndex, setCardIndex] = useState(0)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetVisible, setSheetVisible] = useState(false)

  const motionRef = useRef<{
    card: Spring
    driftY: Spring
    sheet: Spring
    pagerGrip: AxisGrip
    sheetGrip: AxisGrip
    wake(): void
  } | null>(null)

  if (!motionRef.current) {
    motionRef.current = {
      card: spring(0, TUNING.navigate),
      driftY: spring(0, TUNING.navigate),
      sheet: spring(0, TUNING.navigate),
      pagerGrip: { holding: false, from: 0, dir: 1, lastProgress: null },
      sheetGrip: { holding: false, from: 0, dir: -1, lastProgress: null },
      wake: () => {},
    }
  }

  const pagerWidth = () => pagerRef.current?.clientWidth || PAGER_FALLBACK_WIDTH
  const sheetHeight = () =>
    sheetRef.current?.offsetHeight || SHEET_FALLBACK_HEIGHT

  const paintNow = useCallback(() => {
    const m = motionRef.current!
    const w = pagerWidth()
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${-m.card.x * w}px, ${m.driftY.x}px, 0px)`
    }
    if (sheetRef.current) {
      const h = sheetHeight()
      sheetRef.current.style.transform = `translate3d(0px, ${(1 - m.sheet.x) * h}px, 0px)`
    }
  }, [])

  useLayoutEffect(() => {
    const m = motionRef.current!
    let raf: number | undefined
    let timer: number | undefined
    let last = performance.now()

    const cancelScheduled = () => {
      if (raf !== undefined) window.cancelAnimationFrame(raf)
      if (timer !== undefined) window.clearTimeout(timer)
      raf = undefined
      timer = undefined
    }

    const tick = () => {
      cancelScheduled()
      const now = performance.now()
      const dt = (now - last) / 1000
      last = now
      const moving = advance(
        [m.card, m.driftY, m.sheet],
        dt,
        reducedRef.current
      )
      paintNow()
      if (
        !moving &&
        m.sheet.target === 0 &&
        m.sheet.x === 0 &&
        !m.sheetGrip.holding
      ) {
        setSheetVisible(false)
      }
      if (moving) {
        raf = window.requestAnimationFrame(tick)
        timer = window.setTimeout(tick, 60)
      }
    }

    m.wake = () => {
      if (raf === undefined) last = performance.now()
      tick()
    }
    paintNow()
    return cancelScheduled
  }, [paintNow])

  const goToCard = useCallback((next: number) => {
    const m = motionRef.current!
    const clamped = Math.min(MAX_CARD, Math.max(0, next))
    setCardIndex(clamped)
    release(m.card, clamped, 0, reducedRef.current)
    m.wake()
  }, [])

  const setSheet = useCallback((open: boolean) => {
    const m = motionRef.current!
    setSheetOpen(open)
    if (open) setSheetVisible(true)
    release(m.sheet, open ? 1 : 0, 0, reducedRef.current)
    m.wake()
  }, [])

  useEffect(() => {
    if (!sheetOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheet(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheetOpen, setSheet])

  const pagerScrub = useMemo<ScrubSink>(
    () => ({
      active: () => motionRef.current!.pagerGrip.holding,
      move(progress, across = 0) {
        const m = motionRef.current!
        const g = m.pagerGrip
        if (!g.holding || reducedRef.current) return
        g.lastProgress = progress
        const raw = g.from + g.dir * progress
        follow(m.card, bandedValue(raw, MAX_CARD, EDGE_LIMIT_SHARE))
        follow(m.driftY, rubberBand(across, 18))
        paintNow()
      },
      end(commit, velocity) {
        const m = motionRef.current!
        const g = m.pagerGrip
        if (!g.holding) return
        const snap = reducedRef.current
        const raw =
          g.lastProgress === null ? g.from : g.from + g.dir * g.lastProgress
        if (g.lastProgress !== null && !snap) {
          follow(m.card, bandedValue(raw, MAX_CARD, EDGE_LIMIT_SHARE))
        }
        const target = stepTarget(g.from, g.dir, MAX_CARD, commit)
        const slope = bandSlope(raw, MAX_CARD, EDGE_LIMIT_SHARE)
        g.holding = false
        g.lastProgress = null
        setCardIndex(target)
        release(m.card, target, g.dir * velocity * slope, snap)
        release(m.driftY, 0, 0, snap)
        m.wake()
      },
    }),
    [paintNow]
  )

  const pagerSurfaces = useCallback((): Surface[] => {
    const m = motionRef.current!
    const travel = pagerWidth()
    const beginDir = (dir: StepDirection) => {
      m.pagerGrip = {
        holding: true,
        from: m.card.x,
        dir,
        lastProgress: null,
      }
    }
    const swapTo = (dir: StepDirection): number | null => {
      const g = m.pagerGrip
      if (
        !g.holding ||
        g.dir === dir ||
        g.lastProgress === null ||
        g.lastProgress >= 0
      )
        return null
      const past = -g.lastProgress
      g.dir = dir
      g.lastProgress = past
      return past
    }
    const advanceSurface: Surface = {
      spec: { axis: 'x', direction: -1, travel, slop: DEFAULT_SLOP },
      oneWay: true,
      begin: () => beginDir(1),
      // Edge commits are no-ops: stepTarget clamps at MAX_CARD inside end().
      commit: () => {},
      handOver: () => swapTo(1),
    }
    const retreatSurface: Surface = {
      spec: { axis: 'x', direction: 1, travel, slop: DEFAULT_SLOP },
      oneWay: true,
      begin: () => beginDir(-1),
      commit: () => {},
      handOver: () => swapTo(-1),
    }
    advanceSurface.reverse = retreatSurface
    retreatSurface.reverse = advanceSurface
    return [advanceSurface, retreatSurface]
  }, [])

  useTouchGesture(pagerRef, {
    enabled: true,
    surfaces: pagerSurfaces,
    scrub: pagerScrub,
    reduced,
  })

  const sheetScrub = useMemo<ScrubSink>(
    () => ({
      active: () => motionRef.current!.sheetGrip.holding,
      move(progress) {
        const m = motionRef.current!
        const g = m.sheetGrip
        if (!g.holding || reducedRef.current) return
        g.lastProgress = progress
        const raw = g.from + g.dir * progress
        follow(m.sheet, Math.max(0, bandedValue(raw, 1, 0.08)))
        paintNow()
      },
      end(commit, velocity) {
        const m = motionRef.current!
        const g = m.sheetGrip
        if (!g.holding) return
        const snap = reducedRef.current
        const raw =
          g.lastProgress === null ? g.from : g.from + g.dir * g.lastProgress
        if (g.lastProgress !== null && !snap) {
          follow(m.sheet, Math.max(0, bandedValue(raw, 1, 0.08)))
        }
        const target = stepTarget(g.from, g.dir, 1, commit)
        const slope = bandSlope(raw, 1, 0.08)
        g.holding = false
        g.lastProgress = null
        setSheetOpen(target === 1)
        release(m.sheet, target, g.dir * velocity * slope, snap)
        m.wake()
      },
    }),
    [paintNow]
  )

  const sheetSurfaces = useCallback((target: Element): Surface[] => {
    if (target.closest('button')) return []
    const m = motionRef.current!
    const travel = sheetHeight()
    const beginDir = (dir: StepDirection) => {
      m.sheetGrip = {
        holding: true,
        from: m.sheet.x,
        dir,
        lastProgress: null,
      }
    }
    const swapTo = (dir: StepDirection): number | null => {
      const g = m.sheetGrip
      if (
        !g.holding ||
        g.dir === dir ||
        g.lastProgress === null ||
        g.lastProgress >= 0
      )
        return null
      const past = -g.lastProgress
      g.dir = dir
      g.lastProgress = past
      return past
    }
    const openSurface: Surface = {
      spec: { axis: 'y', direction: -1, travel, slop: DEFAULT_SLOP },
      oneWay: true,
      begin: () => beginDir(1),
      commit: () => {},
      handOver: () => swapTo(1),
    }
    const makeClose = (slop: number, scroller?: HTMLElement): Surface => {
      const s: Surface = {
        spec: { axis: 'y', direction: 1, travel, slop },
        scroller,
        oneWay: true,
        reverse: openSurface,
        begin: () => beginDir(-1),
        commit: () => {},
        handOver: () => swapTo(-1),
      }
      openSurface.reverse = s
      return s
    }

    const scroller = target.closest<HTMLElement>("[data-lab='sheet-scroller']")
    if (scroller && m.sheet.x >= 0.999) {
      if (scroller.scrollTop > 0) return []
      return [makeClose(0, scroller)]
    }
    return [makeClose(DEFAULT_SLOP), openSurface]
  }, [])

  useTouchGesture(sheetRef, {
    enabled: sheetVisible,
    surfaces: sheetSurfaces,
    scrub: sheetScrub,
    reduced,
  })

  return (
    <main data-lab="page" data-testid="lab-page" className="lab-page">
      <header>
        <h1>Touch scroll lab</h1>
        <p>Scroll vertically past the pager or open the scrollable sheet.</p>
      </header>

      <div className="lab-spacer">
        <p>Upper scroll block (45dvh) so tests run at scrollY &gt; 0.</p>
      </div>

      <section aria-label="Card pager">
        <div className="lab-controls">
          <span role="status">{`Card ${cardIndex + 1} of ${CARDS.length}`}</span>
          <div>
            <button
              type="button"
              className="lab-button"
              onClick={() => goToCard(cardIndex - 1)}
              disabled={cardIndex === 0}
            >
              Previous card
            </button>{' '}
            <button
              type="button"
              className="lab-button"
              onClick={() => goToCard(cardIndex + 1)}
              disabled={cardIndex === MAX_CARD}
            >
              Next card
            </button>
          </div>
        </div>

        <div
          ref={pagerRef}
          data-lab="pager"
          data-testid="lab-pager"
          className="lab-pager"
        >
          <div
            ref={trackRef}
            data-lab="pager-track"
            data-testid="lab-pager-track"
            className="lab-pager-track"
          >
            {CARDS.map((title, idx) => (
              <article
                key={title}
                data-lab={`card-${idx}`}
                className="lab-card"
              >
                <h2>{title}</h2>
                <p>Swipe sideways to scrub cards, or vertically to scroll.</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <div>
        <button
          type="button"
          className="lab-button"
          onClick={() => setSheet(true)}
        >
          Open sheet
        </button>
      </div>

      <div className="lab-spacer">
        <p>Lower scroll block so vertical page scrolling has room below.</p>
      </div>

      <div className="lab-sheet-backdrop">
        <section
          ref={sheetRef}
          aria-label="Scrollable bottom sheet"
          data-lab="sheet"
          data-open={sheetVisible ? 'true' : 'false'}
          data-testid="lab-sheet"
          className="lab-sheet"
          inert={!sheetVisible}
        >
          <div data-lab="sheet-header" className="lab-sheet-header">
            <strong>Sheet details</strong>
            <button
              type="button"
              className="lab-button"
              onClick={() => setSheet(false)}
            >
              Close sheet
            </button>
          </div>
          <div
            data-lab="sheet-scroller"
            data-testid="lab-sheet-scroller"
            className="lab-sheet-scroller"
          >
            {ROWS.map((row) => (
              <div key={row} className="lab-sheet-row">
                {row}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
