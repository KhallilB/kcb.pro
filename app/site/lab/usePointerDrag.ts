import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { trailingSlope } from '@app/eclipse/gesture'
import type { Point } from '@app/eclipse/projection'

export interface PointerDrag {
  /** Return false to leave this pointer alone. */
  start(at: Point, event: PointerEvent): boolean
  move(delta: Point, at: Point): void
  /** Velocity in px/s from a 100 ms least-squares fit; `cancelled` when the browser took the pointer. */
  end(velocity: Point, cancelled: boolean): void
}

interface Held {
  id: number
  first: Point
  samples: { t: number; x: number; y: number }[]
}

/** Free 2D drag for surfaces with `touch-action: none`: they own every touch statically. */
export function usePointerDrag(
  root: RefObject<HTMLElement | null>,
  drag: PointerDrag
): void {
  const latest = useRef(drag)
  useLayoutEffect(() => {
    latest.current = drag
  })

  useEffect(() => {
    const element = root.current
    if (!element) return
    let held: Held | null = null

    const point = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY })

    function down(e: PointerEvent) {
      if (held || !e.isPrimary || e.button !== 0) return
      const at = point(e)
      if (!latest.current.start(at, e)) return
      held = {
        id: e.pointerId,
        first: at,
        samples: [{ t: e.timeStamp, ...at }],
      }
      try {
        element!.setPointerCapture(e.pointerId)
      } catch {
        // Synthetic pointers have no active id to capture; moves still bubble here.
      }
    }
    function move(e: PointerEvent) {
      if (!held || e.pointerId !== held.id) return
      const at = point(e)
      held.samples.push({ t: e.timeStamp, ...at })
      latest.current.move(
        { x: at.x - held.first.x, y: at.y - held.first.y },
        at
      )
    }
    function finish(e: PointerEvent, cancelled: boolean) {
      if (!held || e.pointerId !== held.id) return
      const { samples } = held
      held = null
      if (!cancelled) samples.push({ t: e.timeStamp, ...point(e) })
      const of = (axis: 'x' | 'y') =>
        trailingSlope(
          samples.map((s) => ({ t: s.t, v: s[axis] })),
          e.timeStamp
        )
      latest.current.end(
        cancelled ? { x: 0, y: 0 } : { x: of('x'), y: of('y') },
        cancelled
      )
    }
    const up = (e: PointerEvent) => finish(e, false)
    const cancel = (e: PointerEvent) => finish(e, true)

    element.addEventListener('pointerdown', down)
    element.addEventListener('pointermove', move)
    element.addEventListener('pointerup', up)
    element.addEventListener('pointercancel', cancel)
    return () => {
      element.removeEventListener('pointerdown', down)
      element.removeEventListener('pointermove', move)
      element.removeEventListener('pointerup', up)
      element.removeEventListener('pointercancel', cancel)
    }
  }, [root])
}
