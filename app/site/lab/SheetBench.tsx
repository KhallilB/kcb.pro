import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { bandRange, bandRangeSlope, DEFAULT_SLOP } from '@app/eclipse/gesture'
import { DECELERATION, nearest, pickDetent } from '@app/eclipse/projection'
import { follow, release, type ScrubSink } from '@app/eclipse/scrub'
import { spring, TUNING } from '@app/eclipse/spring'
import {
  useTouchGesture,
  type Surface,
} from '@app/site/eclipse/useTouchGesture'
import type { LabMode } from './mode'
import { useSpringLoop } from './useSpringLoop'

/** Visible share of the viewport at Peek, Half and Full. */
export const DETENTS = [0.25, 0.55, 0.9] as const
const NAMES = ['Peek', 'Half', 'Full'] as const
const FULL = DETENTS.length - 1
const BAND = 0.08
const IOS_BAND = 0.55
const ROWS = Array.from({ length: 30 }, (_, i) => `Place ${i + 1}`)

type Dir = 1 | -1

const banded = (raw: number) =>
  bandRange(raw, DETENTS[0], DETENTS[FULL], BAND, IOS_BAND)
const bandedSlope = (raw: number) =>
  bandRangeSlope(raw, DETENTS[0], DETENTS[FULL], BAND, IOS_BAND)

function viewportHeight() {
  return window.innerHeight || 800
}

interface SheetProps {
  reduced: boolean
  onClose(): void
}

function DetentButtons({
  current,
  go,
}: {
  current: number
  go(i: number): void
}) {
  return (
    <div className="lab-sheet-detents" role="group" aria-label="Sheet height">
      {NAMES.map((name, i) => (
        <button
          key={name}
          type="button"
          className="lab-chip"
          aria-pressed={current === i}
          onClick={() => go(i)}
        >
          {name}
        </button>
      ))}
    </div>
  )
}

function List({ scrollable }: { scrollable: boolean }) {
  return (
    <ul
      data-lab="sheet-list"
      data-scroll={scrollable ? 'on' : 'locked'}
      className="lab-sheet-list"
    >
      {ROWS.map((row) => (
        <li key={row}>{row}</li>
      ))}
    </ul>
  )
}

function EngineSheet({ reduced, onClose }: SheetProps) {
  const sheetRef = useRef<HTMLElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const [detent, setDetent] = useState(0)
  // The list scrolls only while the sheet rests at Full; moving, a touch must catch the sheet.
  const [resting, setResting] = useState(false)
  const motion = useRef({
    sheet: spring(0, TUNING.navigate),
    grip: {
      holding: false,
      from: 0,
      dir: 1 as Dir,
      last: null as number | null,
    },
  }).current
  const reducedRef = useRef(reduced)
  useLayoutEffect(() => {
    reducedRef.current = reduced
  })

  const paint = useCallback(() => {
    const h = viewportHeight()
    const p = motion.sheet.x
    if (sheetRef.current)
      sheetRef.current.style.transform = `translate3d(0, ${(DETENTS[FULL] - p) * h}px, 0)`
    if (backdropRef.current) {
      const dim = (p - DETENTS[1]) / (DETENTS[FULL] - DETENTS[1])
      backdropRef.current.style.opacity = String(
        0.15 + 0.35 * Math.min(1, Math.max(0, dim))
      )
    }
  }, [motion])
  const wake = useSpringLoop({
    springs: [motion.sheet],
    paint,
    reduced,
    rest: () => setResting(motion.sheet.x === DETENTS[FULL]),
  })

  // Arrives at Peek from below the screen.
  useLayoutEffect(() => {
    release(motion.sheet, DETENTS[0], 0, reducedRef.current)
    wake()
  }, [motion, wake])

  const go = useCallback(
    (i: number) => {
      setDetent(i)
      setResting(false)
      release(motion.sheet, DETENTS[i], motion.sheet.v, reducedRef.current)
      wake()
    },
    [motion, wake]
  )

  const scrub = useMemo<ScrubSink>(
    () => ({
      active: () => motion.grip.holding,
      move(progress) {
        const g = motion.grip
        if (!g.holding) return
        g.last = progress
        follow(motion.sheet, banded(g.from + g.dir * progress))
        paint()
      },
      end(_commit, velocity) {
        const g = motion.grip
        if (!g.holding) return
        g.holding = false
        const raw = g.last === null ? g.from : g.from + g.dir * g.last
        g.last = null
        const v = g.dir * velocity * bandedSlope(raw)
        // Fast rate: a quick flick moves one detent, only a hard throw skips one.
        const i = pickDetent(raw, v, DETENTS, DECELERATION.fast)
        setDetent(i)
        setResting(false)
        release(motion.sheet, DETENTS[i], v, reducedRef.current)
        wake()
      },
    }),
    [motion, paint, wake]
  )

  const surfaces = useCallback(
    (target: Element): Surface[] => {
      if (target.closest('button')) return []
      const travel = viewportHeight()
      const begin = (dir: Dir) => {
        setResting(false)
        motion.grip = { holding: true, from: motion.sheet.x, dir, last: null }
      }
      const swap = (dir: Dir): number | null => {
        const g = motion.grip
        if (!g.holding || g.dir === dir || g.last === null || g.last >= 0)
          return null
        const past = -g.last
        g.dir = dir
        g.last = past
        return past
      }
      const up: Surface = {
        spec: { axis: 'y', direction: -1, travel, slop: DEFAULT_SLOP },
        oneWay: true,
        begin: () => begin(1),
        commit: () => {},
        handOver: () => swap(1),
      }
      const down = (slop: number, scroller?: HTMLElement): Surface => {
        const s: Surface = {
          spec: { axis: 'y', direction: 1, travel, slop },
          scroller,
          oneWay: true,
          reverse: up,
          begin: () => begin(-1),
          commit: () => {},
          handOver: () => swap(-1),
        }
        up.reverse = s
        return s
      }
      const list = target.closest<HTMLElement>("[data-lab='sheet-list']")
      const atFull =
        motion.sheet.target === DETENTS[FULL] &&
        Math.abs(motion.sheet.x - DETENTS[FULL]) < 0.002
      if (list && atFull) {
        // The list owns the touch unless it sits at its top and the finger pulls down.
        if (list.scrollTop > 0) return []
        return [down(0, list)]
      }
      return [down(DEFAULT_SLOP), up]
    },
    [motion]
  )

  useTouchGesture(sheetRef, { enabled: true, surfaces, scrub, reduced })

  return (
    <div className="lab-sheet-layer" data-lab="sheet-layer" data-mode="engine">
      <div ref={backdropRef} className="lab-sheet-dim" onClick={onClose} />
      <section
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label="Places sheet"
        data-lab="sheet"
        data-detent={NAMES[detent]}
        className="lab-sheet lab-sheet-engine"
      >
        <div className="lab-sheet-grabber" aria-hidden="true" />
        <header className="lab-sheet-head">
          <DetentButtons current={detent} go={go} />
          <button type="button" className="lab-chip" onClick={onClose}>
            Close
          </button>
        </header>
        <List scrollable={resting} />
      </section>
    </div>
  )
}

function PlatformSheet({ onClose }: SheetProps) {
  const layerRef = useRef<HTMLDivElement>(null)
  const [detent, setDetent] = useState(0)
  const top = (i: number) => DETENTS[i] * (layerRef.current?.clientHeight ?? 0)

  useLayoutEffect(() => {
    if (layerRef.current) layerRef.current.scrollTop = top(0)
  }, [])

  return (
    <div
      ref={layerRef}
      className="lab-sheet-layer lab-sheet-snap"
      data-lab="sheet-layer"
      data-mode="platform"
      onScroll={(e) => {
        const h = e.currentTarget.clientHeight || 1
        setDetent(nearest(e.currentTarget.scrollTop / h, DETENTS))
      }}
    >
      <div className="lab-sheet-dim lab-sheet-dim-timeline" />
      <div className="lab-sheet-snap-track">
        {DETENTS.map((d) => (
          <span
            key={d}
            className="lab-sheet-snap-point"
            style={{ top: `${(d / 1.9) * 100}%` }}
          />
        ))}
        <section
          role="dialog"
          aria-modal="true"
          aria-label="Places sheet"
          data-lab="sheet"
          data-detent={NAMES[detent]}
          className="lab-sheet lab-sheet-platform"
        >
          <div className="lab-sheet-grabber" aria-hidden="true" />
          <header className="lab-sheet-head">
            <DetentButtons
              current={detent}
              go={(i) =>
                layerRef.current?.scrollTo?.({
                  top: top(i),
                  behavior: 'smooth',
                })
              }
            />
            <button type="button" className="lab-chip" onClick={onClose}>
              Close
            </button>
          </header>
          <List scrollable />
        </section>
      </div>
    </div>
  )
}

function StockSheet({ onClose }: SheetProps) {
  const [detent, setDetent] = useState(1)
  return (
    <div className="lab-sheet-layer" data-lab="sheet-layer" data-mode="stock">
      <div className="lab-sheet-dim" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Places sheet"
        data-lab="sheet"
        data-detent={NAMES[detent]}
        className="lab-sheet lab-sheet-stock"
        style={{ height: `${DETENTS[detent] * 100}dvh` }}
      >
        <header className="lab-sheet-head">
          <DetentButtons current={detent} go={setDetent} />
          <button type="button" className="lab-chip" onClick={onClose}>
            Close
          </button>
        </header>
        <List scrollable />
      </section>
    </div>
  )
}

export function SheetBench({
  mode,
  reduced,
}: {
  mode: LabMode
  reduced: boolean
}) {
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => {
    setOpen(false)
    opener.current?.focus()
  }, [])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    document.documentElement.dataset.labLocked = 'true'
    return () => {
      window.removeEventListener('keydown', onKey)
      delete document.documentElement.dataset.labLocked
    }
  }, [open, close])

  const Sheet =
    mode === 'engine'
      ? EngineSheet
      : mode === 'platform'
        ? PlatformSheet
        : StockSheet
  return (
    <>
      <button
        ref={opener}
        type="button"
        className="lab-chip"
        data-lab="sheet-open"
        onClick={() => setOpen(true)}
      >
        Open sheet
      </button>
      {open && <Sheet key={mode} reduced={reduced} onClose={close} />}
    </>
  )
}
