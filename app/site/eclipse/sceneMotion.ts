import { layout } from '@app/eclipse/geometry'
import { advance, spring, TUNING, type Spring } from '@app/eclipse/spring'
import {
  measureGalleryControls,
  measureScene,
  type SceneSizes,
} from './measureScene'
import { paintScene, type ViewDisplay } from './paint'
import { createSceneAims } from './sceneAims'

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

// First arrival: a beat, a slow fan, then each link names itself alone.
const INTRO_HOLD = 250
const ROLL_START = 1750
const ROLL_STEP = 1400
const ROLL_HOLD = 800
const IDLE_STEP = 7000
// A winking field leans this far toward the viewer, a softer hover.
const WINK_SWAY = 0.7
const WINK_HOLD = 1600
const TABS_START = 900

export function startSceneMotion(
  element: HTMLElement,
  {
    fieldIds,
    getTargets,
    arrival,
    tabsCalled,
    media,
  }: {
    fieldIds: string[]
    getTargets: () => Targets
    arrival: number
    tabsCalled: Set<string>
    media: MediaQueryList | undefined
  }
) {
  const intro = Date.now() - arrival < ROLL_START
  const fanAt = intro ? arrival + INTRO_HOLD : 0
  const quietUntil = arrival + ROLL_START + 4 * ROLL_STEP
  const initialTargets = getTargets()
  const { fan, about, leanX, leanY, open, peek, sway, wink, link, wipe, grow, moon, label, play, springs } = sceneSprings(fieldIds, initialTargets, intro)
  const pulses = new Map<Spring, number>()
  let frameHandle: number | undefined
  let fallbackTimer: number | undefined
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
    fieldIds, getTargets, tabsCalled, media, wake,
    rollStep: ROLL_STEP, tabsStart: TABS_START, winkSway: WINK_SWAY,
    layers, display, pulses,
    wipe, moon, label, grow, play,
    fan, about, leanX, leanY, open, peek, sway, wink, link,
  })
  let firstPaint = true

  function cancelTick() {
    if (frameHandle !== undefined) window.cancelAnimationFrame(frameHandle)
    window.clearTimeout(fallbackTimer)
    frameHandle = fallbackTimer = undefined
  }

  function idle(targets: Targets) {
    return (
      !media?.matches &&
      !document.hidden &&
      !targets.isBioOpen &&
      targets.openFieldIndex === null &&
      targets.activeContactIndex === null &&
      !keyboardFocusInside()
    )
  }
  // Hover and the focus a click leaves behind must not freeze idle motion.
  function keyboardFocusInside() {
    const active = document.activeElement
    return (
      !!active && element.contains(active) && active.matches(':focus-visible')
    )
  }
  function clearPulse(s: Spring) {
    window.clearTimeout(pulses.get(s))
    pulses.delete(s)
  }
  const value = (spring: Spring) => spring.x
  function tick() {
    cancelTick()
    if (!mounted) return
    const now = performance.now()
    const viewport = { width: window.innerWidth, height: window.innerHeight }
    const sceneLayout = layout(viewport, fieldIds.length)
    const targets = getTargets()
    if (!idle(targets)) {
      for (const s of pulses.keys()) clearPulse(s)
    }
    aimViews(targets)
    aimFields(targets, sceneLayout, Date.now() >= fanAt)
    const moving = advance(
      springs,
      (now - last) / 1000,
      Boolean(media?.matches || (firstPaint && targets.openFieldIndex !== null))
    )
    last = now
    sizes ??= measureScene(element, sceneLayout, viewport)
    const activeLayers =
      targets.openFieldIndex === null
        ? undefined
        : layers[targets.openFieldIndex]
    const gallery = activeLayers?.length === 1 ? activeLayers[0] : undefined
    const galleryControlsHeight =
      gallery?.dataset.layer === 'look' ? measureGalleryControls(gallery) : 0
    paintScene(
      element,
      viewport,
      sceneLayout,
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
      frameHandle = window.requestAnimationFrame(tick)
      fallbackTimer = window.setTimeout(tick, 60)
    }
  }

  function wake() {
    if (frameHandle === undefined) last = performance.now()
    tick()
  }

  function remeasure() {
    sizes = undefined
    wake()
  }

  function pulse(s: Spring, duration: number) {
    if (!idle(getTargets())) return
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
  const unwatch = watchSceneMotion({
    element, media, arrival, fanAt, quietUntil, link, wink, idle: () => idle(getTargets()), pulse,
    previewFieldIndex: () => getTargets().previewFieldIndex,
    wake, remeasure, isMounted: () => mounted,
    rollStart: ROLL_START, rollStep: ROLL_STEP, rollHold: ROLL_HOLD,
    idleStep: IDLE_STEP, winkHold: WINK_HOLD,
  })
  function stop() {
    mounted = false
    cancelTick()
    stopTabCall()
    for (const s of pulses.keys()) clearPulse(s)
    unwatch()
  }
  return { wake, stop }
}

function watchSceneMotion(scene: {
  element: HTMLElement
  media: MediaQueryList | undefined
  arrival: number
  fanAt: number
  quietUntil: number
  link: Spring[]
  wink: Spring[]
  idle: () => boolean
  pulse: (spring: Spring, duration: number) => void
  previewFieldIndex: () => number | null
  wake: () => void
  remeasure: () => void
  isMounted: () => boolean
  rollStart: number
  rollStep: number
  rollHold: number
  idleStep: number
  winkHold: number
}) {
  const { rollStart, rollStep, rollHold, idleStep, winkHold } = scene
  const { element, media, arrival, fanAt, quietUntil, link, wink, idle, pulse, previewFieldIndex, wake, remeasure, isMounted } = scene
  const rollCall: number[] = []
  link.forEach((s, i) => {
    const delay = arrival + rollStart + i * rollStep - Date.now()
    if (delay > 0)
      rollCall.push(window.setTimeout(() => pulse(s, rollHold), delay))
  })
  if (fanAt > Date.now())
    rollCall.push(window.setTimeout(wake, fanAt - Date.now()))
  // Links speak only in the arrival roll call; idle beats are field winks.
  let next = 0
  const winks = window.setInterval(() => {
    if (!idle() || Date.now() < quietUntil) return
    const index = next++ % wink.length
    if (index !== previewFieldIndex()) pulse(wink[index], winkHold)
  }, idleStep)
  element.setAttribute('data-live', '')
  wake()
  const observer =
    typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(remeasure)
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
    if (isMounted()) remeasure()
  })
  document.fonts?.addEventListener('loadingdone', remeasure)
  window.addEventListener('resize', remeasure)
  document.addEventListener('visibilitychange', wake)
  media?.addEventListener('change', wake)
  return () => {
    rollCall.forEach((timer) => window.clearTimeout(timer))
    window.clearInterval(winks)
    observer?.disconnect()
    galleryObserver?.disconnect()
    window.removeEventListener('resize', remeasure)
    document.removeEventListener('visibilitychange', wake)
    document.fonts?.removeEventListener('loadingdone', remeasure)
    media?.removeEventListener('change', wake)
  }
}

function sceneSprings(fieldIds: string[], initialTargets: Targets, intro: boolean) {
  const group = (
    length: number,
    tune: readonly [number, number],
    initial = 0
  ) => Array.from({ length }, () => spring(initial, tune))
  const fan = spring(
    initialTargets.isBioOpen || initialTargets.openFieldIndex !== null ? 1 : 0,
    intro ? TUNING.intro : TUNING.fan
  )
  const about = spring(Number(initialTargets.isBioOpen), TUNING.about)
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
  if (initialTargets.openFieldIndex !== null)
    open[initialTargets.openFieldIndex].x = 1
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
  return { fan, about, leanX, leanY, open, peek, sway, wink, link, wipe, grow, moon, label, play, springs }
}
