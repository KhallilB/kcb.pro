import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import {
  DEFAULT_SLOP,
  rawProgress,
  startGesture,
  type Gesture,
  type GestureSpec,
  type GestureState,
  type Sample,
} from '@app/eclipse/gesture'
import type { ScrubSink } from '@app/eclipse/scrub'

export interface Surface {
  spec: GestureSpec
  begin(): void
  commit(): void
  /** The scroll box the touch began in: its first move claims only toward progress, at the top. */
  scroller?: HTMLElement
  /** Locking the other way drops the surface, leaving the axis to a sibling. */
  oneWay?: boolean
  /** The opposite slide on this axis: it takes the touch once this one is dragged back past rest. */
  reverse?: Surface
  /** Takes the scrub from its reverse; returns how far past rest the finger is, in the reverse's progress. */
  handOver?(): number | null
}

export interface TouchGestureOptions {
  enabled: boolean
  surfaces(target: Element, at: { x: number; y: number }): Surface[]
  scrub: ScrubSink
  reduced: boolean
}

type Candidate = { surface: Surface; gesture: Gesture }
interface Touching {
  id: number
  first: Sample
  candidates: Candidate[]
  winner: Candidate | null
  // Where the winner's progress is 0: the first sample, moved by each hand-over.
  origin: Sample
}

const sampleOf = (touches: TouchList, id: number, t: number) => {
  const touch = Array.from(touches).find((p) => p.identifier === id)
  return touch && { x: touch.clientX, y: touch.clientY, t }
}

function decide(
  { surface, gesture }: Candidate,
  first: Sample,
  s: Sample
): GestureState | 'drop' | 'wait' {
  const state = gesture.move(s)
  if (state.kind === 'rejected') return 'drop'
  const { scroller, spec, oneWay } = surface
  const toward = (s[spec.axis] - first[spec.axis]) * spec.direction > 0
  if (!scroller) {
    if (state.kind !== 'dragging') return 'wait'
    return !oneWay || toward ? state : 'drop'
  }
  if (s.x === first.x && s.y === first.y) return 'wait'
  // Scroller surfaces use slop 0: the first real move decides, else the scroll keeps the touch.
  return state.kind === 'dragging' && toward && scroller.scrollTop <= 0
    ? state
    : 'drop'
}

/** One-finger drags on `root` drive `scrub`; the first surface to reach dragging owns the touch. */
export function useTouchGesture(
  root: RefObject<HTMLElement | null>,
  options: TouchGestureOptions
): void {
  const latest = useRef(options)
  useLayoutEffect(() => {
    latest.current = options
  })

  useEffect(() => {
    const element = root.current
    if (!element) return
    let touch: Touching | null = null
    let armed = false
    let disarmTimer: number | undefined

    function swallow(event: Event) {
      event.preventDefault()
      event.stopPropagation()
      disarm()
    }
    function arm() {
      if (armed) return
      armed = true
      element!.addEventListener('click', swallow, true)
    }
    function disarm() {
      armed = false
      window.clearTimeout(disarmTimer)
      element!.removeEventListener('click', swallow, true)
    }
    // Drops the gesture but keeps the touch, so its lift still clears the swallower.
    function cancel() {
      if (!touch) return
      if (touch.winner) latest.current.scrub.end(false, 0)
      touch.candidates = []
      touch.winner = null
    }
    function finish() {
      touch = null
      if (armed) disarmTimer = window.setTimeout(disarm, 0)
    }
    function selectionInside() {
      const selection = document.getSelection()
      return (
        !!selection &&
        !selection.isCollapsed &&
        element!.contains(selection.anchorNode)
      )
    }

    function start(event: TouchEvent) {
      if (event.touches.length !== 1) return cancel()
      cancel()
      disarm()
      const point = event.touches[0]
      const first = { x: point.clientX, y: point.clientY, t: event.timeStamp }
      touch = {
        id: point.identifier,
        first,
        candidates: [],
        winner: null,
        origin: first,
      }
      const { enabled, scrub, surfaces } = latest.current
      if (!enabled || scrub.active() || selectionInside()) return
      // Pinch-zoomed pans and Apple Pencil strokes belong to the browser.
      if ((window.visualViewport?.scale ?? 1) > 1.01) return
      if ((point as { touchType?: string }).touchType === 'stylus') return
      if (!(event.target instanceof Element)) return
      // A browser never targets inert content; a synthetic touch on it starts nothing.
      if (event.target.closest('[inert]')) return
      touch.candidates = surfaces(event.target, first).map((surface) => ({
        surface,
        gesture: startGesture(surface.spec, first),
      }))
    }

    function move(event: TouchEvent) {
      if (!touch) return
      if (event.touches.length > 1) return cancel()
      const s = sampleOf(event.touches, touch.id, event.timeStamp)
      if (!s) return
      const { first } = touch
      const { scrub, reduced } = latest.current
      const claiming = !touch.winner
      let state: GestureState | undefined
      if (touch.winner) state = touch.winner.gesture.move(s)
      else {
        const waiting: Candidate[] = []
        for (const candidate of touch.candidates) {
          const verdict = decide(candidate, first, s)
          if (verdict === 'wait') waiting.push(candidate)
          else if (verdict !== 'drop') {
            touch.winner = candidate
            state = verdict
            break
          }
        }
        touch.candidates = waiting
      }
      // Only a touch a gesture could still own may swallow the click.
      if (
        (touch.winner || touch.candidates.length) &&
        Math.max(Math.abs(s.x - first.x), Math.abs(s.y - first.y)) >
          DEFAULT_SLOP
      )
        arm()
      if (!touch.winner) return
      if (claiming) touch.winner.surface.begin()
      // A refused begin, or a route change under the finger, drops the scrub.
      if (!scrub.active()) return cancel()
      if (event.cancelable) event.preventDefault()
      const cross = touch.winner.surface.spec.axis === 'x' ? 'y' : 'x'
      if (state?.kind !== 'dragging' || reduced) return
      const across = s[cross] - first[cross]
      const { surface } = touch.winner
      if (!surface.reverse) {
        scrub.move(state.progress, across)
        return
      }
      // Paired slides take progress below 0, so the open field closes with the finger.
      const raw = rawProgress(surface.spec, touch.origin, s)
      scrub.move(Math.min(1, raw), across)
      const past = raw < 0 ? surface.reverse.handOver?.() : null
      if (past == null) return
      handTo(touch, surface.reverse, past * surface.spec.travel, s)
      scrub.move(rawProgress(surface.reverse.spec, touch.origin, s), across)
    }

    // The reverse starts `pastPx` into its own direction, so the follower never jumps.
    function handTo(t: Touching, surface: Surface, pastPx: number, s: Sample) {
      const { axis, direction } = surface.spec
      const origin = { ...s, [axis]: s[axis] - direction * pastPx }
      const gesture = startGesture({ ...surface.spec, slop: 0 }, origin)
      gesture.move(s)
      t.winner = { surface, gesture }
      t.origin = origin
    }

    function end(event: TouchEvent) {
      if (!touch || sampleOf(event.touches, touch.id, 0)) return
      const { winner } = touch
      finish()
      const { scrub } = latest.current
      if (!winner || !scrub.active()) return
      const state = winner.gesture.release(event.timeStamp)
      const commit = state.kind === 'released' && state.commit
      scrub.end(commit, state.kind === 'released' ? state.velocity : 0)
      if (commit) winner.surface.commit()
    }

    function lost() {
      cancel()
      finish()
    }
    function hidden() {
      if (document.hidden) cancel()
    }

    element.addEventListener('touchstart', start, { passive: true })
    element.addEventListener('touchmove', move, { passive: false })
    element.addEventListener('touchend', end)
    element.addEventListener('touchcancel', lost)
    window.addEventListener('resize', cancel)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      cancel()
      disarm()
      element.removeEventListener('touchstart', start)
      element.removeEventListener('touchmove', move)
      element.removeEventListener('touchend', end)
      element.removeEventListener('touchcancel', lost)
      window.removeEventListener('resize', cancel)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [root])
}
