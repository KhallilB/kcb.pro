import {
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react'
import { layout } from '@app/eclipse/geometry'
import { rubberBand } from '@app/eclipse/gesture'
import { follow, pinHolds, release } from '@app/eclipse/scrub'
import { advance, spring, TUNING, type Spring } from '@app/eclipse/spring'
import { measure, paint, type PhaseDisplay } from './paint'
import { isUATransition } from './ua-transition'

export interface Targets {
  deal: string
  open: number | null
  about: boolean
  peek: number | null
  press: boolean
  pressing: boolean
  link: number | null
  phase: number | null
  moon: number | null
  playing: boolean
}

type ScrubKind = 'close' | 'bio' | 'phase' | 'open'
/** A finger driving one spring; `end` hands it back at the release velocity. */
export interface Scrub {
  begin(kind: ScrubKind, index?: number): void // phase index, or field index for 'open'
  move(progress: number, across?: number): void // across: finger px off the locked axis
  end(commit: boolean, velocity: number): void
  active(): boolean
  /** Hands an open scrub that the finger has pushed past rest to field `index`; returns how far past, in progress. */
  swap(index: number): number | null
}

const preference = () => window.matchMedia?.('(prefers-reduced-motion: reduce)')
function subscribePreference(update: () => void) {
  const media = preference()
  media?.addEventListener('change', update)
  return () => media?.removeEventListener('change', update)
}
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribePreference,
    () => preference()?.matches ?? false,
    () => false
  )
}

// First arrival: a beat, a slow fan, then each link names itself alone.
const INTRO_HOLD = 250
const ROLL_START = 1750
const ROLL_STEP = 1400
const ROLL_HOLD = 800
const IDLE_STEP = 7000
// A winking field leans this far toward the viewer, a softer hover.
const WINK_SWAY = 0.7
const WINK_HOLD = 1600
// A field's first opening names its other tabs in the roll call's rhythm,
// each held until the next takes over.
const TABS_START = 900

const routeKey = (t: Targets) => [t.deal, t.open, t.about, t.phase].join()

export function useMotion(
  root: RefObject<HTMLElement | null>,
  fieldIds: string[],
  targets: Targets
): Scrub {
  const current = useRef(targets)
  const refresh = useRef<(() => void) | null>(null)
  const live = useRef<Scrub | null>(null)
  // Stable across renders; delegates to the loop of the current effect run.
  const [handle] = useState<Scrub>(() => ({
    begin: (kind, index) => live.current?.begin(kind, index),
    move: (progress, across) => live.current?.move(progress, across),
    end: (commit, velocity) => live.current?.end(commit, velocity),
    active: () => live.current?.active() ?? false,
    swap: (index) => live.current?.swap(index) ?? null,
  }))
  const arrival = useRef<number | null>(null)
  const tabsCalled = useRef(new Set<string>())
  const deal = targets.deal
  useLayoutEffect(() => {
    current.current = targets
    refresh.current?.()
  }, [targets])

  useLayoutEffect(() => {
    const element = root.current
    if (!element) return
    arrival.current ??= Date.now()
    const intro = Date.now() - arrival.current < ROLL_START
    const fanAt = intro ? arrival.current + INTRO_HOLD : 0
    const quietUntil = arrival.current + ROLL_START + 4 * ROLL_STEP
    const group = (
      length: number,
      profile: readonly [number, number],
      initial = 0
    ) => Array.from({ length }, () => spring(initial, profile))
    const fan = spring(
      current.current.about || current.current.open !== null ? 1 : 0,
      intro ? TUNING.intro : TUNING.fan
    )
    const about = spring(Number(current.current.about), TUNING.navigate)
    const leanX = spring(0, TUNING.point),
      leanY = spring(0, TUNING.point)
    // Cross-axis finger drift on an open drag; apart from lean so hover keeps its tuning.
    const driftX = spring(0, TUNING.navigate),
      driftY = spring(0, TUNING.navigate)
    const open = group(fieldIds.length, TUNING.navigate),
      peek = group(fieldIds.length, TUNING.point)
    // Idle sway has its own slow springs so hover stays quick.
    const sway = group(fieldIds.length, TUNING.sway)
    const wink = group(fieldIds.length, TUNING.wink),
      link = group(4, TUNING.point)
    const wipe = group(fieldIds.length, TUNING.navigate, 1)
    const grow = group(fieldIds.length, TUNING.navigate)
    const moon = group(4, TUNING.moon)
    const label = spring(1, TUNING.label)
    const play = spring(0, TUNING.play)
    if (current.current.open !== null) open[current.current.open].x = 1
    const springs = [
      fan,
      about,
      leanX,
      leanY,
      driftX,
      driftY,
      ...open,
      ...peek,
      ...wink,
      ...sway,
      ...link,
      ...wipe,
      ...grow,
      ...moon,
      label,
      play,
    ]
    const media = preference()
    const pulses = new Map<Spring, number>()
    let frame: number | undefined
    let fallback: number | undefined
    let last = performance.now()
    let mounted = true
    let sizes: ReturnType<typeof measure> | undefined
    const layers = Array.from(
      element.querySelectorAll('[data-stage]'),
      (stage) => [...stage.querySelectorAll<HTMLElement>('[data-layer]')]
    )
    const display: PhaseDisplay = {
      field: null,
      current: 0,
      previous: 0,
      name: 0,
    }
    const phaseCall: number[] = []
    let firstPaint = true
    let routed = routeKey(current.current)
    type Held = { kind: ScrubKind; spring: Spring; route: string }
    // `from` is the spring where the finger grabbed it, so a drag mid-flight never snaps.
    type Scrubbing = Held & {
      from: number
      progress: number | null
      across: number
    }
    let scrub: Scrubbing | null = null
    let pin: (Held & { value: number }) | null = null
    // A phase swipe shows `to` ahead of the route; it ends when the route moves or a cancel settles.
    let swipe: {
      from: number
      to: number
      route: string
      cancelled: boolean
    } | null = null

    function cancelTick() {
      if (frame !== undefined) window.cancelAnimationFrame(frame)
      window.clearTimeout(fallback)
      frame = fallback = undefined
    }

    // An open drag, or its release waiting for the route, owns the home stage.
    const opening = () => (scrub ?? pin)?.kind === 'open'
    // Open adds the finger's progress, close and bio take it away; a phase swipe is the wipe.
    function grip({ kind, from }: Scrubbing, progress: number) {
      if (kind === 'phase') return progress
      return Math.min(
        1,
        Math.max(0, kind === 'open' ? from + progress : from - progress)
      )
    }
    const grab = (kind: ScrubKind, spring: Spring, route: string) => ({
      kind,
      spring,
      route,
      from: spring.x,
      progress: null,
      across: 0,
    })
    function schedule() {
      if (frame !== undefined) return
      last = performance.now()
      frame = window.requestAnimationFrame(tick)
    }

    function idle() {
      const t = current.current
      return (
        !opening() &&
        !media?.matches &&
        !document.hidden &&
        !t.about &&
        t.open === null &&
        t.link === null &&
        !keyboardFocusInside()
      )
    }
    // Hover and the focus a click leaves behind must not freeze idle motion.
    function keyboardFocusInside() {
      const active = document.activeElement
      return (
        !!active &&
        !!element?.contains(active) &&
        active.matches(':focus-visible')
      )
    }
    function phaseIdle() {
      const t = current.current
      return (
        !media?.matches &&
        !document.hidden &&
        t.open !== null &&
        t.moon === null
      )
    }
    function clearPulse(s: Spring) {
      window.clearTimeout(pulses.get(s))
      pulses.delete(s)
    }
    function stopPhaseCall() {
      phaseCall.forEach((timer) => window.clearTimeout(timer))
      phaseCall.length = 0
      moon.forEach(clearPulse)
    }
    function resetRead(field: number, index: number) {
      const layer = layers[field][index]
      if (layer?.dataset.layer !== 'read') return
      const read = layer.querySelector<HTMLElement>('[data-phase="read"]')
      if (read) read.scrollTop = 0
    }
    function aimPhases(t: Targets) {
      if (swipe && swipe.route !== routeKey(t)) {
        // A cancel aimed the wipe at 0; whatever route arrives must finish revealing.
        if (swipe.cancelled && t.open !== null) wipe[t.open].target = 1
        swipe = null
      }
      const next = swipe?.to ?? t.phase ?? 0
      const opening = display.field !== t.open
      const changing = !opening && display.current !== next
      if (opening || changing || !phaseIdle()) stopPhaseCall()
      if (t.open !== null) {
        const active = layers[t.open]
        if (opening || changing) {
          display.previous = opening ? next : display.current
          const reveal = wipe[t.open]
          reveal.x = opening ? 1 : 0
          reveal.target = 1
          reveal.v = 0
          resetRead(t.open, next)
        }
        const id = fieldIds[t.open]
        if (opening && phaseIdle() && !tabsCalled.current.has(id)) {
          tabsCalled.current.add(id)
          active
            .map((_, i) => i)
            .filter((i) => i !== next)
            .forEach((i, beat) =>
              phaseCall.push(
                window.setTimeout(
                  () => {
                    moon.forEach(clearPulse)
                    pulse(moon[i], ROLL_STEP)
                  },
                  TABS_START + beat * ROLL_STEP
                )
              )
            )
        }
      }
      display.field = t.open
      display.current = next
      const called = moon.findIndex((s) => pulses.has(s))
      // A swipe lights its neighbour's moon past halfway.
      const back = swipe?.cancelled || (scrub && (scrub.progress ?? 0) <= 0.5)
      const lit = swipe && back ? swipe.from : next
      const name = t.moon ?? (called < 0 ? lit : called)
      if (opening || name !== display.name) {
        display.name = name
        label.x = 0
        label.v = 0
      }
      moon.forEach((s, i) => {
        s.target = Number(
          t.open !== null && (i === lit || i === t.moon || i === called)
        )
      })
      grow.forEach((s, i) => {
        s.target = Number(
          i === t.open &&
            layers[i].length === 1 &&
            layers[i][next]?.dataset.layer === 'read'
        )
      })
      play.target = Number(t.playing)
    }
    const value = (s: Spring) => s.x
    function tick() {
      cancelTick()
      if (!mounted || !element) return
      const now = performance.now()
      const view = { width: window.innerWidth, height: window.innerHeight }
      const l = layout(view, fieldIds.length)
      const t = current.current
      if (!idle() && pulses.size) {
        for (const s of pulses.keys()) if (!moon.includes(s)) clearPulse(s)
      }
      aimPhases(t)
      const set = (s: Spring, [k, c]: readonly [number, number]) => {
        s.k = k
        s.c = c
      }
      const aim = t.pressing ? TUNING.press : TUNING.point
      for (const s of [leanX, leanY, ...peek, ...link]) set(s, aim)
      for (const s of moon) set(s, t.pressing ? TUNING.press : TUNING.moon)
      const pressed = t.press ? 1.5 : 1
      const amount =
        t.open === null && t.peek !== null && !opening() ? pressed : 0
      const slot = t.peek === null ? undefined : l.slots[t.peek]
      fan.target = Number(Date.now() >= fanAt)
      about.target = Number(t.about)
      leanX.target = (slot?.dx ?? 0) * l.r * 0.07 * amount
      leanY.target = (slot?.dy ?? 0) * l.r * 0.07 * amount
      open.forEach((s, i) => {
        s.target = Number(i === t.open)
      })
      peek.forEach((s, i) => {
        s.target = i === t.peek ? amount : 0
      })
      sway.forEach((s, i) => {
        s.target = WINK_SWAY * Number(pulses.has(wink[i]))
      })
      wink.forEach((s) => {
        s.target = Number(pulses.has(s))
      })
      link.forEach((s, i) => {
        s.target = Number(t.open === null && (t.link === i || pulses.has(s)))
      })
      const key = routeKey(t)
      // Any route change drops the finger, and frees a pin so it cannot stick.
      if (scrub?.route !== key) scrub = null
      driftX.target = driftY.target = 0
      if (scrub && scrub.progress !== null && !media?.matches) {
        follow(scrub.spring, grip(scrub, scrub.progress))
        if (scrub.kind === 'open') {
          const slot = l.slots[open.indexOf(scrub.spring)]
          const drift = Math.abs(slot.dx) >= Math.abs(slot.dy) ? driftY : driftX
          follow(drift, rubberBand(scrub.across, 0.25 * l.r))
        }
      }
      if (pin) {
        // The spring's target was just aimed at the route.
        if (pin.route === key && pinHolds(pin.value, pin.spring.target))
          pin.spring.target = pin.value
        else pin = null
      }
      const browserAnimated =
        key !== routed && isUATransition(window.location.pathname)
      routed = key
      const moving = advance(
        springs,
        (now - last) / 1000,
        Boolean(
          media?.matches || (firstPaint && t.open !== null) || browserAnimated
        )
      )
      last = now
      if (swipe?.cancelled && t.open !== null && wipe[t.open].x <= 0.001) {
        const reveal = wipe[t.open]
        display.current = display.previous
        reveal.x = reveal.target = 1
        reveal.v = 0
        swipe = null
      }
      if (!sizes) {
        element.style.setProperty('--r', l.r + 'px')
        sizes = measure(element, { layout: l, view })
      }
      paint(
        element,
        view,
        l,
        fieldIds,
        {
          fan: fan.x,
          about: about.x,
          leanX: leanX.x + driftX.x,
          leanY: leanY.x + driftY.x,
          open: open.map(value),
          peek: peek.map((s, i) => Math.max(s.x, sway[i].x)),
          wink: wink.map(value),
          link: link.map(value),
          wipe: wipe.map(value),
          grow: grow.map(value),
          moon: moon.map(value),
          label: label.x,
          play: play.x,
        },
        sizes,
        display
      )
      firstPaint = false
      if (moving) {
        frame = window.requestAnimationFrame(tick)
        fallback = window.setTimeout(tick, 60)
      }
    }

    function wake() {
      if (frame === undefined) last = performance.now()
      tick()
    }

    live.current = {
      begin(kind, index) {
        const t = current.current
        if (scrub || pin || swipe) return
        const route = routeKey(t)
        if (kind === 'open') {
          const spring = open[index ?? -1]
          if (t.open !== null || t.about || !spring) return
          scrub = grab(kind, spring, route)
          // Drops a pressed wedge's peek even when reduced motion sends no moves.
          schedule()
          return
        }
        if (kind === 'phase') {
          const toPhase = index
          const from = t.phase ?? 0
          const field = t.open
          if (field === null || toPhase === undefined || toPhase === from)
            return
          if (!layers[field][toPhase]) return
          stopPhaseCall()
          resetRead(field, toPhase)
          display.previous = display.current
          display.current = toPhase
          const reveal = wipe[field]
          reveal.x = reveal.target = 0
          reveal.v = 0
          swipe = { from, to: toPhase, route, cancelled: false }
          scrub = grab(kind, reveal, route)
          return
        }
        const spring =
          kind === 'bio' ? (t.about ? about : null) : open[t.open ?? -1]
        if (spring) scrub = grab(kind, spring, route)
      },
      move(progress, across = 0) {
        if (!scrub || media?.matches) return
        scrub.progress = progress
        scrub.across = across
        schedule()
      },
      end(commit, velocity) {
        if (!scrub) return
        const snap = Boolean(media?.matches)
        // Close and bio run against progress; open and a phase swipe run with it.
        const direct = swipe || scrub.kind === 'open'
        const { progress } = scrub
        // The lift may beat the next frame: start from the finger, from now.
        if (progress !== null && !snap)
          follow(scrub.spring, grip(scrub, progress))
        last = performance.now()
        const value = direct ? Number(commit) : commit ? 0 : 1
        const v = direct ? velocity : -velocity
        release(scrub.spring, value, v, snap)
        if (scrub.kind === 'open')
          for (const s of [driftX, driftY]) release(s, 0, 0, snap)
        if (swipe) swipe.cancelled = !commit
        pin = { ...scrub, value }
        scrub = null
        wake()
      },
      active: () => scrub !== null || pin !== null || swipe !== null,
      swap(index) {
        if (scrub?.kind !== 'open' || scrub.progress === null) return null
        const past = -(scrub.from + scrub.progress)
        const spring = open[index]
        if (past <= 0 || !spring || spring === scrub.spring) return null
        follow(scrub.spring, 0)
        scrub = grab('open', spring, scrub.route)
        schedule()
        return past
      },
    }

    function remeasure() {
      sizes = undefined
      wake()
    }

    function pulse(s: Spring, duration: number) {
      if (!(moon.includes(s) ? phaseIdle() : idle())) return
      window.clearTimeout(pulses.get(s))
      pulses.set(
        s,
        window.setTimeout(() => {
          pulses.delete(s)
          wake()
        }, duration)
      )
      wake()
    }
    const rollCall: number[] = []
    link.forEach((s, i) => {
      const delay = arrival.current! + ROLL_START + i * ROLL_STEP - Date.now()
      if (delay > 0)
        rollCall.push(window.setTimeout(() => pulse(s, ROLL_HOLD), delay))
    })
    if (fanAt > Date.now())
      rollCall.push(window.setTimeout(wake, fanAt - Date.now()))
    // Links speak only in the arrival roll call; idle beats are field winks.
    let next = 0
    const winks = window.setInterval(() => {
      if (!idle() || Date.now() < quietUntil) return
      const index = next++ % wink.length
      if (index !== current.current.peek) pulse(wink[index], WINK_HOLD)
    }, IDLE_STEP)
    refresh.current = wake
    element.setAttribute('data-live', '')
    wake()
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(remeasure)
    element
      .querySelectorAll(
        '[data-part="line"], [data-part="switch"], h1, [data-part="bio"] > div, [data-stage] > h2, [data-stage] > p, [data-stage] > nav'
      )
      .forEach((el) => observer?.observe(el))
    const galleryObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(wake)
    element
      .querySelectorAll(
        '[data-layer="look"]:only-child :is(figcaption, [data-part="filmstrip"])'
      )
      .forEach((el) => galleryObserver?.observe(el))
    document.fonts?.ready.then(() => {
      if (mounted) remeasure()
    })
    document.fonts?.addEventListener('loadingdone', remeasure)
    window.addEventListener('resize', remeasure)
    document.addEventListener('visibilitychange', wake)
    media?.addEventListener('change', wake)
    return () => {
      mounted = false
      refresh.current = null
      live.current = null
      cancelTick()
      stopPhaseCall()
      for (const s of pulses.keys()) clearPulse(s)
      rollCall.forEach((timer) => window.clearTimeout(timer))
      window.clearInterval(winks)
      observer?.disconnect()
      galleryObserver?.disconnect()
      window.removeEventListener('resize', remeasure)
      document.removeEventListener('visibilitychange', wake)
      document.fonts?.removeEventListener('loadingdone', remeasure)
      media?.removeEventListener('change', wake)
    }
  }, [root, fieldIds, deal])
  return handle
}
