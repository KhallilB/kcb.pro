import type { Sample, TraceEvent } from './trace-stats'

export interface TraceTargets {
  /** Element rects (and data-* state of the first match) sampled every frame. */
  rects: Record<string, string>
  /** scrollTop of the first match, sampled every frame. */
  scrolls?: Record<string, string>
}

export interface TraceRect {
  x: number
  y: number
  w: number
  h: number
}

export interface TraceFrame {
  t: number
  finger: Sample | null
  scrollY: number
  rects: Record<string, TraceRect[]>
  state: Record<string, Record<string, string>>
  scrolls: Record<string, number>
}

export interface Trace {
  meta: {
    version: 1
    bench: string
    mode: string
    startedAt: string
    userAgent: string
    dpr: number
    viewport: { w: number; h: number }
    maxTouchPoints: number
    reducedMotion: boolean
  }
  frames: TraceFrame[]
  events: TraceEvent[]
}

export interface Recording {
  stop(): Trace
}

// Caps memory on a forgotten recording: 30 s of 120 Hz frames.
const MAX_FRAMES = 3600
const round = (v: number) => Math.round(v * 10) / 10

const POINTER = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']
const TOUCH = ['touchstart', 'touchmove', 'touchend', 'touchcancel']

/** Records frames and input on `window` until stopped; times are ms from the start. */
export function startRecording(
  bench: string,
  mode: string,
  targets: TraceTargets
): Recording {
  const t0 = performance.now()
  const frames: TraceFrame[] = []
  const events: TraceEvent[] = []
  let finger: Sample | null = null
  let raf = 0

  const rel = (t: number) => round(t - t0)
  // The record control's own taps would read as the last gesture's lift.
  const ignored = (e: Event) =>
    e.target instanceof Element && !!e.target.closest('[data-trace-ignore]')

  function onPointer(e: PointerEvent) {
    if (ignored(e)) return
    const t = rel(e.timeStamp)
    const coalesced = e.getCoalescedEvents?.() ?? []
    const samples = (coalesced.length ? coalesced : [e]).map((c) => ({
      t: rel(c.timeStamp),
      x: round(c.clientX),
      y: round(c.clientY),
    }))
    events.push({
      t,
      type: e.type,
      pointerType: e.pointerType,
      x: round(e.clientX),
      y: round(e.clientY),
      samples,
    })
    const pressed =
      e.type === 'pointerdown' || (e.type === 'pointermove' && e.buttons)
    finger = pressed ? { t, x: round(e.clientX), y: round(e.clientY) } : null
  }

  // Bubble phase on window: runs after the lab's handlers, so defaultPrevented is final.
  function onTouch(e: TouchEvent) {
    if (ignored(e)) return
    const touch = e.touches[0] ?? e.changedTouches[0]
    events.push({
      t: rel(e.timeStamp),
      type: e.type,
      pointerType: 'touch',
      x: round(touch?.clientX ?? 0),
      y: round(touch?.clientY ?? 0),
      samples: [],
      cancelable: e.cancelable,
      defaultPrevented: e.defaultPrevented,
    })
  }

  function frame(now: number) {
    const rects: TraceFrame['rects'] = {}
    const state: TraceFrame['state'] = {}
    for (const [name, selector] of Object.entries(targets.rects)) {
      const els = [...document.querySelectorAll<HTMLElement>(selector)]
      rects[name] = els.map((el) => {
        const r = el.getBoundingClientRect()
        return {
          x: round(r.x),
          y: round(r.y),
          w: round(r.width),
          h: round(r.height),
        }
      })
      if (els[0]) state[name] = { ...els[0].dataset } as Record<string, string>
    }
    const scrolls: TraceFrame['scrolls'] = {}
    for (const [name, selector] of Object.entries(targets.scrolls ?? {})) {
      const el = document.querySelector(selector)
      if (el) scrolls[name] = round(el.scrollTop)
    }
    frames.push({
      t: rel(now),
      finger,
      scrollY: round(window.scrollY),
      rects,
      state,
      scrolls,
    })
    if (frames.length < MAX_FRAMES) raf = requestAnimationFrame(frame)
  }

  for (const type of POINTER)
    window.addEventListener(type, onPointer as EventListener, { passive: true })
  for (const type of TOUCH)
    window.addEventListener(type, onTouch as EventListener, { passive: true })
  raf = requestAnimationFrame(frame)

  const meta: Trace['meta'] = {
    version: 1,
    bench,
    mode,
    startedAt: new Date().toISOString(),
    userAgent: navigator.userAgent,
    dpr: window.devicePixelRatio,
    viewport: { w: window.innerWidth, h: window.innerHeight },
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    reducedMotion:
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  }

  return {
    stop() {
      cancelAnimationFrame(raf)
      for (const type of POINTER)
        window.removeEventListener(type, onPointer as EventListener)
      for (const type of TOUCH)
        window.removeEventListener(type, onTouch as EventListener)
      return { meta, frames, events }
    },
  }
}
