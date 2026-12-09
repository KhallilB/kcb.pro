import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { flushSync } from 'react-dom'
import { rubberBand } from '@app/eclipse/gesture'
import { DECELERATION, pickDetent } from '@app/eclipse/projection'
import { follow, release } from '@app/eclipse/scrub'
import { spring, TUNING } from '@app/eclipse/spring'
import type { LabMode } from './mode'
import { usePointerDrag } from './usePointerDrag'
import { useSpringLoop } from './useSpringLoop'

export const STORIES = [
  { title: 'Night ferry', hue: 210 },
  { title: 'Salt flats', hue: 32 },
  { title: 'Glasshouse', hue: 140 },
  { title: 'Late train', hue: 280 },
] as const

const CARD_RADIUS = 16
// Pulled fully down, the open card shrinks to 0.86 with 28 px corners.
const PULL_SCALE = 0.14
const PULL_RADIUS = 28
const IOS_BAND = 0.55
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

interface Rect {
  left: number
  top: number
  width: number
  height: number
}

function viewport() {
  return { w: window.innerWidth || 390, h: window.innerHeight || 844 }
}

function rectOf(el: Element | null | undefined): Rect {
  const r = el?.getBoundingClientRect()
  if (!r || !r.width) return { left: 16, top: 200, width: 170, height: 150 }
  return { left: r.left, top: r.top, width: r.width, height: r.height }
}

function Story({ index, children }: { index: number; children?: ReactNode }) {
  const { title, hue } = STORIES[index]
  return (
    <>
      <div
        className="lab-morph-hero"
        style={{
          background: `linear-gradient(150deg, hsl(${hue} 60% 46%), hsl(${hue + 40} 55% 22%))`,
        }}
      >
        <strong className="lab-morph-title">{title}</strong>
      </div>
      {children}
    </>
  )
}

interface OverlayProps {
  index: number
  reduced: boolean
  from: Rect
  onClosed(): void
}

function EngineOverlay({ index, reduced, from, onClosed }: OverlayProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const dimRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const motion = useRef({
    m: spring(0, TUNING.navigate),
    dx: spring(0, TUNING.navigate),
    dy: spring(0, TUNING.navigate),
    q: spring(0, TUNING.navigate),
    start: { dx: 0, dy: 0 },
    closing: false,
  }).current
  const reducedRef = useRef(reduced)
  useLayoutEffect(() => {
    reducedRef.current = reduced
  })

  const paint = useCallback(() => {
    const panel = panelRef.current
    if (!panel) return
    const { w, h } = viewport()
    const m = motion.m.x
    const q = clamp01(motion.q.x)
    const width = lerp(from.width, w, m)
    const height = lerp(from.height, h, m)
    const radius = lerp(CARD_RADIUS, 0, m) + PULL_RADIUS * q
    panel.style.transformOrigin = `${width / 2}px ${height / 2}px`
    panel.style.transform = `translate3d(${from.left * (1 - m) + motion.dx.x}px, ${from.top * (1 - m) + motion.dy.x}px, 0) scale(${1 - PULL_SCALE * q})`
    panel.style.clipPath = `inset(0px ${w - width}px ${h - height}px 0px round ${radius}px)`
    panel.dataset.progress = m.toFixed(3)
    if (dimRef.current)
      dimRef.current.style.opacity = String(0.7 * clamp01(m) * (1 - 0.6 * q))
  }, [motion, from])

  const wake = useSpringLoop({
    springs: [motion.m, motion.dx, motion.dy, motion.q],
    paint,
    reduced,
    rest() {
      if (motion.closing) onClosed()
    },
  })

  const settle = useCallback(
    (close: boolean, v = { x: 0, y: 0 }) => {
      const snap = reducedRef.current
      motion.closing = close
      panelRef.current?.setAttribute('data-state', close ? 'closing' : 'open')
      release(motion.m, close ? 0 : 1, 0, snap)
      release(motion.dx, 0, v.x, snap)
      release(motion.dy, 0, v.y, snap)
      release(motion.q, 0, v.y / (viewport().h * 0.5), snap)
      wake()
    },
    [motion, wake]
  )

  useLayoutEffect(() => {
    paint()
    settle(false)
    closeRef.current?.focus({ preventScroll: true })
  }, [paint, settle])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && settle(true)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [settle])

  usePointerDrag(panelRef, {
    start(_at, e) {
      if ((e.target as Element).closest('button')) return false
      // Caught mid-flight: hold every spring where it is.
      follow(motion.m, motion.m.x)
      motion.start = { dx: motion.dx.x, dy: motion.dy.x }
      follow(motion.dx, motion.dx.x)
      follow(motion.dy, motion.dy.x)
      follow(motion.q, motion.q.x)
      motion.closing = false
      panelRef.current?.setAttribute('data-state', 'held')
      return true
    },
    move(d) {
      const h = viewport().h
      const dy = motion.start.dy + d.y
      follow(motion.dx, motion.start.dx + d.x)
      follow(motion.dy, dy < 0 ? -rubberBand(-dy, 60, IOS_BAND) : dy)
      follow(motion.q, clamp01(dy / (h * 0.5)))
      paint()
    },
    end(v, cancelled) {
      if (cancelled) return settle(false)
      const h = viewport().h
      const close =
        pickDetent(motion.dy.x, v.y, [0, h * 0.5], DECELERATION.fast) === 1
      settle(close, v)
    },
  })

  return (
    <div className="lab-morph-layer" data-lab="morph-layer" data-mode="engine">
      <div ref={dimRef} className="lab-morph-dim" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={STORIES[index].title}
        className="lab-morph-panel lab-morph-engine"
        data-lab="morph-panel"
        data-state="opening"
      >
        <Story index={index}>
          <p className="lab-morph-body">
            Pull down anywhere to shrink the card; let go fast and it flies back
            into its slot at your speed.
          </p>
        </Story>
        <button
          ref={closeRef}
          type="button"
          className="lab-chip lab-morph-close"
          onClick={() => settle(true)}
        >
          Close
        </button>
      </div>
    </div>
  )
}

function StaticOverlay({ index, onClose }: { index: number; onClose(): void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => closeRef.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="lab-morph-layer" data-lab="morph-layer">
      <div className="lab-morph-dim" style={{ opacity: 0.7 }} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={STORIES[index].title}
        className="lab-morph-panel lab-morph-static"
        data-lab="morph-panel"
        data-state="open"
      >
        <Story index={index}>
          <p className="lab-morph-body">
            Only the Close button or Escape gets you out: the platform has no
            way to scrub this transition with a finger.
          </p>
        </Story>
        <button
          ref={closeRef}
          type="button"
          className="lab-chip lab-morph-close"
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </div>
  )
}

type ViewTransitionDoc = Document & {
  startViewTransition?(update: () => void): { finished: Promise<void> }
}

export function MorphBench({
  mode,
  reduced,
}: {
  mode: LabMode
  reduced: boolean
}) {
  const [open, setOpen] = useState<number | null>(null)
  const [from, setFrom] = useState<Rect | null>(null)
  const cards = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    if (open === null) return
    document.documentElement.dataset.labLocked = 'true'
    return () => {
      delete document.documentElement.dataset.labLocked
    }
  }, [open])

  // Stock swaps instantly; Best CSS morphs with a play-only View Transition.
  const swap = useCallback(
    (card: HTMLElement | null, update: () => void, opening: boolean) => {
      const doc = document as ViewTransitionDoc
      if (mode === 'stock' || reduced || !doc.startViewTransition || !card)
        return update()
      if (opening) card.style.setProperty('view-transition-name', 'lab-morph')
      const t = doc.startViewTransition(() => {
        card.style.setProperty(
          'view-transition-name',
          opening ? 'none' : 'lab-morph'
        )
        flushSync(update)
      })
      void t.finished.finally(() =>
        card.style.removeProperty('view-transition-name')
      )
    },
    [mode, reduced]
  )

  const openCard = (i: number) => {
    const card = cards.current[i]
    if (mode === 'engine') {
      setFrom(rectOf(card))
      setOpen(i)
      return
    }
    swap(card ?? null, () => setOpen(i), true)
  }

  const closed = useCallback(() => {
    const i = open
    setOpen(null)
    if (i !== null) cards.current[i]?.focus({ preventScroll: true })
  }, [open])

  return (
    <div className="lab-morph-bench">
      <div className="lab-morph-grid" data-lab="morph-grid">
        {STORIES.map((story, i) => (
          <button
            key={story.title}
            ref={(el) => {
              cards.current[i] = el
            }}
            type="button"
            className="lab-morph-card"
            data-lab={`morph-card-${i}`}
            style={{ visibility: open === i ? 'hidden' : undefined }}
            onClick={() => openCard(i)}
          >
            <Story index={i} />
          </button>
        ))}
      </div>
      {open !== null && mode === 'engine' && from && (
        <EngineOverlay
          key={open}
          index={open}
          reduced={reduced}
          from={from}
          onClosed={closed}
        />
      )}
      {open !== null && mode !== 'engine' && (
        <StaticOverlay
          index={open}
          onClose={() => swap(cards.current[open] ?? null, closed, false)}
        />
      )}
    </div>
  )
}
