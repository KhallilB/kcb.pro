import {
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type RefObject,
} from 'react'
import { layout } from '@app/eclipse/geometry'
import { advance, spring, TUNING, type Spring } from '@app/eclipse/spring'
import { measureGalleryControls, measureScene, type SceneSizes } from './measureScene'
import { paintScene, type ViewDisplay } from './paint'
import { createSceneAims } from './sceneAims'
import { watchSceneMotion } from './sceneMotion'

export interface Targets {
  displayedSide: string
  openFieldIndex: number | null
  isBioOpen: boolean
  previewFieldIndex: number | null
  isFieldPressed: boolean
  activeContactIndex: number | null
  selectedViewIndex: number | null
  pointedViewIndex: number | null
  isWatchPlaying: boolean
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

export function useMotion(
  root: RefObject<HTMLElement | null>,
  fieldIds: string[],
  targets: Targets
): void {
  const current = useRef(targets)
  const refresh = useRef<(() => void) | null>(null)
  const arrival = useRef<number | null>(null)
  const tabsCalled = useRef(new Set<string>())
  const displayedSide = targets.displayedSide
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
      tune: readonly [number, number],
      initial = 0
    ) => Array.from({ length }, () => spring(initial, tune))
    const fan = spring(
      current.current.isBioOpen || current.current.openFieldIndex !== null
        ? 1
        : 0,
      intro ? TUNING.intro : TUNING.fan
    )
    const about = spring(Number(current.current.isBioOpen), TUNING.about)
    const leanX = spring(0, TUNING.lean),
      leanY = spring(0, TUNING.lean)
    const open = group(fieldIds.length, TUNING.open),
      peek = group(fieldIds.length, TUNING.lean)
    // Idle sway has its own slow springs so hover stays quick.
    const sway = group(fieldIds.length, TUNING.sway)
    const wink = group(fieldIds.length, TUNING.wink),
      link = group(4, TUNING.lean)
    const wipe = group(fieldIds.length, TUNING.wipe, 1)
    const grow = group(fieldIds.length, TUNING.grow)
    const moon = group(4, TUNING.moon)
    const label = spring(1, TUNING.label)
    const play = spring(0, TUNING.play)
    if (current.current.openFieldIndex !== null)
      open[current.current.openFieldIndex].x = 1
    const springs = [
      fan,
      about,
      leanX,
      leanY,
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
    let sizes: SceneSizes | undefined
    const layers = Array.from(
      element.querySelectorAll('[data-stage]'),
      (stage) => [...stage.querySelectorAll<HTMLElement>('[data-layer]')]
    )
    const display: ViewDisplay = {
      fieldIndex: null,
      currentViewIndex: 0,
      previousViewIndex: 0,
      labelViewIndex: 0,
    }
    const { aimViews, aimFields, stopTabCall } = createSceneAims({
      fieldIds, getTargets: () => current.current, tabsCalled: tabsCalled.current, media, wake,
      rollStep: ROLL_STEP, tabsStart: TABS_START, winkSway: WINK_SWAY,
      layers, display, pulses,
      wipe, moon, label, grow, play,
      fan, about, leanX, leanY, open, peek, sway, wink, link,
    })
    let firstPaint = true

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
        !t.isBioOpen &&
        t.openFieldIndex === null &&
        t.activeContactIndex === null &&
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
    function clearPulse(s: Spring) {
      window.clearTimeout(pulses.get(s))
      pulses.delete(s)
    }
    const value = (s: Spring) => s.x
    function tick() {
      cancelTick()
      if (!mounted || !element) return
      const now = performance.now()
      const view = { width: window.innerWidth, height: window.innerHeight }
      const l = layout(view, fieldIds.length)
      const t = current.current
      if (!idle()) {
        for (const s of pulses.keys()) clearPulse(s)
      }
      aimViews(t)
      aimFields(t, l, Date.now() >= fanAt)
      const moving = advance(
        springs,
        (now - last) / 1000,
        Boolean(media?.matches || (firstPaint && t.openFieldIndex !== null))
      )
      last = now
      sizes ??= measureScene(element, l, view)
      const activeLayers =
        t.openFieldIndex === null
          ? undefined
          : layers[t.openFieldIndex]
      const gallery = activeLayers?.length === 1 ? activeLayers[0] : undefined
      const galleryControlsHeight =
        gallery?.dataset.layer === 'look' ? measureGalleryControls(gallery) : 0
      paintScene(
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
        display,
        galleryControlsHeight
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
    refresh.current = wake
    const unwatch = watchSceneMotion({
      element, media, arrival: arrival.current, fanAt, quietUntil, link, wink, idle: idle, pulse,
      previewFieldIndex: () => current.current.previewFieldIndex,
      wake, remeasure, isMounted: () => mounted,
      rollStart: ROLL_START, rollStep: ROLL_STEP, rollHold: ROLL_HOLD,
      idleStep: IDLE_STEP, winkHold: WINK_HOLD,
    })
    return () => {
      mounted = false
      refresh.current = null
      cancelTick()
      stopTabCall()
      for (const s of pulses.keys()) clearPulse(s)
      unwatch()
    }
  }, [root, fieldIds, displayedSide])
}
