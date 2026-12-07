import {
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type RefObject,
} from 'react'
import { layout, type Sizes } from '@app/eclipse/geometry'
import { advance, spring, TUNING, type Spring } from '@app/eclipse/spring'
import { measure, paint } from './paint'

export interface Targets {
  deal: string
  open: number | null
  about: boolean
  peek: number | null
  press: boolean
  link: number | null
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

export function useMotion(
  root: RefObject<HTMLElement | null>,
  fieldIds: string[],
  targets: Targets
): void {
  const current = useRef(targets)
  const refresh = useRef<(() => void) | null>(null)
  const arrival = useRef<number | null>(null)
  const deal = targets.deal
  useLayoutEffect(() => {
    current.current = targets
    refresh.current?.()
  }, [targets])

  useLayoutEffect(() => {
    const element = root.current
    if (!element) return
    arrival.current ??= Date.now()
    const group = (
      length: number,
      tune: readonly [number, number],
      initial = 0
    ) => Array.from({ length }, () => spring(initial, tune))
    const fan = spring(
      current.current.about || current.current.open !== null ? 1 : 0,
      TUNING.fan
    )
    const about = spring(Number(current.current.about), TUNING.about)
    const leanX = spring(0, TUNING.lean),
      leanY = spring(0, TUNING.lean)
    const open = group(fieldIds.length, TUNING.open),
      peek = group(fieldIds.length, TUNING.lean)
    const wink = group(fieldIds.length, TUNING.wink),
      link = group(4, TUNING.lean)
    const wipe = group(fieldIds.length, TUNING.wipe, 1)
    const grow = group(fieldIds.length, TUNING.grow)
    const moon = group(4, TUNING.moon)
    const label = spring(1, TUNING.label)
    const play = spring(0, TUNING.play)
    if (current.current.open !== null) open[current.current.open].x = 1
    const springs = [
      fan,
      about,
      leanX,
      leanY,
      ...open,
      ...peek,
      ...wink,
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
    let sizes: Sizes | undefined

    function cancelTick() {
      if (frame !== undefined) window.cancelAnimationFrame(frame)
      window.clearTimeout(fallback)
      frame = fallback = undefined
    }

    function idle() {
      const t = current.current
      return (
        !media?.matches &&
        !document.hidden &&
        !t.about &&
        t.open === null &&
        t.peek === null &&
        t.link === null &&
        !element?.contains(document.activeElement)
      )
    }
    function clearPulses() {
      pulses.forEach((timer) => window.clearTimeout(timer))
      pulses.clear()
    }
    const value = (s: Spring) => s.x
    function tick() {
      cancelTick()
      if (!mounted || !element) return
      const now = performance.now()
      const view = { width: window.innerWidth, height: window.innerHeight }
      const l = layout(view, fieldIds.length)
      const t = current.current
      if (!idle()) clearPulses()
      const amount =
        t.open === null && t.peek !== null ? (t.press ? 1.5 : 1) : 0
      const slot = t.peek === null ? undefined : l.slots[t.peek]
      fan.target = 1
      about.target = Number(t.about)
      leanX.target = (slot?.dx ?? 0) * l.r * 0.07 * amount
      leanY.target = (slot?.dy ?? 0) * l.r * 0.07 * amount
      open.forEach((s, i) => {
        s.target = Number(i === t.open)
      })
      peek.forEach((s, i) => {
        s.target = i === t.peek ? amount : 0
      })
      wink.forEach((s) => {
        s.target = Number(pulses.has(s))
      })
      link.forEach((s, i) => {
        s.target = Number(t.open === null && (t.link === i || pulses.has(s)))
      })
      const moving = advance(
        springs,
        (now - last) / 1000,
        Boolean(media?.matches)
      )
      last = now
      if (!sizes) {
        element.style.setProperty('--r', l.r + 'px')
        sizes = measure(element)
      }
      paint(
        element,
        view,
        l,
        fieldIds,
        {
          fan: fan.x,
          about: about.x,
          leanX: leanX.x,
          leanY: leanY.x,
          open: open.map(value),
          peek: peek.map(value),
          wink: wink.map(value),
          link: link.map(value),
          wipe: wipe.map(value),
          grow: grow.map(value),
          moon: moon.map(value),
          label: label.x,
          play: play.x,
        },
        sizes
      )
      if (moving) {
        frame = window.requestAnimationFrame(tick)
        fallback = window.setTimeout(tick, 60)
      }
    }

    function wake() {
      if (frame === undefined) last = performance.now()
      tick()
    }

    function remeasure() {
      sizes = undefined
      wake()
    }

    function pulse(s: Spring, duration: number) {
      if (!idle()) return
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
      const delay = arrival.current! + 1250 + i * 430 - Date.now()
      if (delay > 0)
        rollCall.push(window.setTimeout(() => pulse(s, 620), delay))
    })
    const sequence = [...wink, ...link]
    let next = 0
    const winks = window.setInterval(() => {
      if (!idle()) return
      const index = next++ % sequence.length
      pulse(sequence[index], index < wink.length ? 900 : 1300)
    }, 4200)
    refresh.current = wake
    element.setAttribute('data-live', '')
    wake()
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(remeasure)
    element
      .querySelectorAll(
        '[data-part="line"], [data-part="switch"], h1, [data-part="bio"] > div'
      )
      .forEach((el) => observer?.observe(el))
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
      cancelTick()
      clearPulses()
      rollCall.forEach((timer) => window.clearTimeout(timer))
      window.clearInterval(winks)
      observer?.disconnect()
      window.removeEventListener('resize', remeasure)
      document.removeEventListener('visibilitychange', wake)
      document.fonts?.removeEventListener('loadingdone', remeasure)
      media?.removeEventListener('change', wake)
    }
  }, [root, fieldIds, deal])
}
