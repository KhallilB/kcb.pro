import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { bandRange, bandRangeSlope } from '@app/eclipse/gesture'
import { DECELERATION, pickCorner, type Point } from '@app/eclipse/projection'
import { follow, release } from '@app/eclipse/scrub'
import { spring, TUNING } from '@app/eclipse/spring'
import type { LabMode } from './mode'
import { usePointerDrag } from './usePointerDrag'
import { useSpringLoop } from './useSpringLoop'

export const CORNER_NAMES = [
  'top left',
  'top right',
  'bottom left',
  'bottom right',
] as const
const INSET = 12
const EDGE_BAND = 40
const IOS_BAND = 0.55
const FALLBACK = { w: 358, h: 420, tw: 128, th: 80 }

interface Box {
  w: number
  h: number
  tw: number
  th: number
}

function cornersOf({ w, h, tw, th }: Box): Point[] {
  const right = Math.max(INSET, w - tw - INSET)
  const bottom = Math.max(INSET, h - th - INSET)
  return [
    { x: INSET, y: INSET },
    { x: right, y: INSET },
    { x: INSET, y: bottom },
    { x: right, y: bottom },
  ]
}

// Free inside the stage; past an edge the tile meets iOS-like resistance.
const band = (v: number, lo: number, hi: number) =>
  bandRange(v, lo, hi, EDGE_BAND, IOS_BAND)
const bandSlope = (v: number, lo: number, hi: number) =>
  bandRangeSlope(v, lo, hi, EDGE_BAND, IOS_BAND)

/** Reads where a CSS transition has the tile right now, so a catch never jumps. */
function computedOffset(el: HTMLElement): Point | null {
  const t = getComputedStyle(el).transform
  if (!t || t === 'none') return null
  const m = t.match(/matrix\(([^)]+)\)/)
  if (!m) return null
  const parts = m[1].split(',').map(Number)
  return { x: parts[4], y: parts[5] }
}

export function ThrowBench({
  mode,
  reduced,
}: {
  mode: LabMode
  reduced: boolean
}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const tileRef = useRef<HTMLButtonElement>(null)
  const [corner, setCorner] = useState(3)
  const cornerRef = useRef(corner)
  const motion = useRef({
    x: spring(0, TUNING.point),
    y: spring(0, TUNING.point),
    from: { x: 0, y: 0 },
    dragging: false,
  }).current
  const latest = useRef({ mode, reduced })
  useLayoutEffect(() => {
    latest.current = { mode, reduced }
  })

  const box = useCallback((): Box => {
    const stage = stageRef.current
    const tile = tileRef.current
    if (!stage?.clientWidth || !tile?.offsetWidth) return FALLBACK
    return {
      w: stage.clientWidth,
      h: stage.clientHeight,
      tw: tile.offsetWidth,
      th: tile.offsetHeight,
    }
  }, [])

  const place = useCallback((p: Point, animate: boolean) => {
    const tile = tileRef.current
    if (!tile) return
    tile.dataset.animate = animate ? 'true' : 'false'
    tile.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`
  }, [])

  const paint = useCallback(() => {
    if (latest.current.mode !== 'engine') return
    place({ x: motion.x.x, y: motion.y.x }, false)
  }, [motion, place])
  const wake = useSpringLoop({ springs: [motion.x, motion.y], paint, reduced })

  const goTo = useCallback(
    (i: number, velocity: Point = { x: 0, y: 0 }) => {
      const c = cornersOf(box())[i]
      cornerRef.current = i
      setCorner(i)
      if (latest.current.mode === 'engine') {
        release(motion.x, c.x, velocity.x, latest.current.reduced)
        release(motion.y, c.y, velocity.y, latest.current.reduced)
        wake()
        return
      }
      motion.x.x = motion.x.target = c.x
      motion.y.x = motion.y.target = c.y
      place(c, !latest.current.reduced)
    },
    [box, motion, place, wake]
  )

  const snap = useCallback(() => {
    const c = cornersOf(box())[cornerRef.current]
    motion.x.x = motion.x.target = c.x
    motion.y.x = motion.y.target = c.y
    motion.x.v = motion.y.v = 0
    place(c, false)
  }, [box, motion, place])

  // Lands in its corner once the stage has a size, and again on each mode switch.
  useLayoutEffect(snap, [mode, snap])

  // Corner offsets go stale when the stage resizes (rotation, dvh); a held tile stays put.
  useEffect(() => {
    const stage = stageRef.current
    if (!stage || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (!motion.dragging) snap()
    })
    observer.observe(stage)
    return () => observer.disconnect()
  }, [motion, snap])

  usePointerDrag(tileRef, {
    start() {
      const tile = tileRef.current!
      const caught =
        latest.current.mode === 'engine'
          ? { x: motion.x.x, y: motion.y.x }
          : latest.current.mode === 'platform'
            ? (computedOffset(tile) ?? { x: motion.x.x, y: motion.y.x })
            : // Stock reads its stored target, so a mid-flight catch jumps.
              { x: motion.x.target, y: motion.y.target }
      motion.from = caught
      motion.dragging = true
      tile.dataset.held = 'true'
      follow(motion.x, caught.x)
      follow(motion.y, caught.y)
      place(caught, false)
      return true
    },
    move(d) {
      const [lo, , , hi] = cornersOf(box())
      const x = band(motion.from.x + d.x, lo.x, hi.x)
      const y = band(motion.from.y + d.y, lo.y, hi.y)
      follow(motion.x, x)
      follow(motion.y, y)
      place({ x, y }, false)
    },
    end(v, cancelled) {
      motion.dragging = false
      delete tileRef.current?.dataset.held
      const corners = cornersOf(box())
      const at = { x: motion.x.x, y: motion.y.x }
      if (latest.current.mode !== 'engine' || cancelled) {
        // Stock and CSS ignore release speed: the nearest corner wins.
        return goTo(
          pickCorner(at, { x: 0, y: 0 }, corners, DECELERATION.normal)
        )
      }
      const [lo, , , hi] = corners
      // The tile moved slower than the finger past an edge; launch at the tile's speed.
      const lift = {
        x: v.x * bandSlope(at.x, lo.x, hi.x),
        y: v.y * bandSlope(at.y, lo.y, hi.y),
      }
      goTo(pickCorner(at, v, corners, DECELERATION.normal), lift)
    },
  })

  return (
    <div
      ref={stageRef}
      className="lab-throw-stage"
      data-lab="throw-stage"
      data-mode={mode}
    >
      <button
        ref={tileRef}
        type="button"
        className="lab-throw-tile"
        data-lab="throw-tile"
        data-corner={CORNER_NAMES[corner]}
        aria-label={`Floating call tile, ${CORNER_NAMES[corner]}. Arrow keys move it.`}
        onKeyDown={(e) => {
          const col = corner % 2
          const row = corner >> 1
          const next =
            e.key === 'ArrowLeft'
              ? row * 2
              : e.key === 'ArrowRight'
                ? row * 2 + 1
                : e.key === 'ArrowUp'
                  ? col
                  : e.key === 'ArrowDown'
                    ? 2 + col
                    : null
          if (next === null) return
          e.preventDefault()
          goTo(next)
        }}
      >
        <span aria-hidden="true">Call · 04:12</span>
      </button>
    </div>
  )
}
