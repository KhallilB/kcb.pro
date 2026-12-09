import { layout, type Layout } from '@app/eclipse/geometry'
import { rubberBand } from '@app/eclipse/gesture'
import { follow, pinHolds, release } from '@app/eclipse/scrub'
import { advance, spring, TUNING, type Spring } from '@app/eclipse/spring'
import {
  measureGalleryControls,
  measureScene,
  type SceneSizes,
} from './measureScene'
import { paintScene, type ViewDisplay } from './paint'
import { isUATransition } from './ua-transition'

export interface Targets {
  displayedSide: string
  closingSide?: boolean
  openFieldIndex: number | null
  isBioOpen: boolean
  previewFieldIndex: number | null
  isFieldPressed: boolean
  // Any press held right now: aiming springs take the quicker press tuning.
  isPressing: boolean
  activeContactIndex: number | null
  selectedViewIndex: number | null
  pointedViewIndex: number | null
  isWatchPlaying: boolean
}

export type ScrubKind = 'close' | 'bio' | 'phase' | 'open'
/** A finger driving one spring; `end` hands it back at the release velocity. */
export interface Scrub {
  begin(kind: ScrubKind, index?: number): void // view index, or field index for 'open'
  move(progress: number, across?: number): void // across: finger px off the locked axis
  end(commit: boolean, velocity: number): void
  active(): boolean
  /** Hands an open scrub that the finger has pushed past rest to field `index`; returns how far past, in progress. */
  swap(index: number): number | null
}

const routeKey = (t: Targets) =>
  [t.displayedSide, t.openFieldIndex, t.isBioOpen, t.selectedViewIndex].join()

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
    sideSwitch = false,
  }: {
    fieldIds: string[]
    getTargets: () => Targets
    arrival: number
    tabsCalled: Set<string>
    media: MediaQueryList | undefined
    sideSwitch?: boolean
  }
) {
  const intro = !sideSwitch && Date.now() - arrival < ROLL_START
  const fanAt = intro ? arrival + INTRO_HOLD : 0
  const quietUntil = arrival + ROLL_START + 4 * ROLL_STEP
  const group = (
    length: number,
    tune: readonly [number, number],
    initial = 0
  ) => Array.from({ length }, () => spring(initial, tune))
  const initialTargets = getTargets()
  const fan = spring(
    initialTargets.isBioOpen || initialTargets.openFieldIndex !== null ? 1 : 0,
    intro ? TUNING.intro : TUNING.fan
  )
  let faceRevealed = sideSwitch || fan.x >= 0.99
  const about = spring(Number(initialTargets.isBioOpen), TUNING.navigate)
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
  if (initialTargets.openFieldIndex !== null)
    open[initialTargets.openFieldIndex].x = 1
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
  let tabCallTimer: number | undefined
  let calledViewIndex: number | null = null
  let firstPaint = true
  let routed = routeKey(initialTargets)
  type Held = { kind: ScrubKind; spring: Spring; route: string }
  // `from` is the spring where the finger grabbed it, so a drag mid-flight never snaps.
  type Scrubbing = Held & { from: number; progress: number | null; across: number }
  let scrub: Scrubbing | null = null
  let pin: (Held & { value: number }) | null = null
  // A view swipe shows `to` ahead of the route; it ends when the route moves or a cancel settles.
  let swipe: {
    from: number
    to: number
    route: string
    cancelled: boolean
  } | null = null

  function cancelTick() {
    if (frameHandle !== undefined) window.cancelAnimationFrame(frameHandle)
    window.clearTimeout(fallbackTimer)
    frameHandle = fallbackTimer = undefined
  }

  // An open drag, or its release waiting for the route, owns the home stage.
  const opening = () => (scrub ?? pin)?.kind === 'open'
  // Open adds the finger's progress, close and bio take it away; a view swipe is the wipe.
  function grip({ kind, from }: Scrubbing, progress: number) {
    if (kind === 'phase') return progress
    return Math.min(
      1,
      Math.max(0, kind === 'open' ? from + progress : from - progress)
    )
  }
  const grab = (kind: ScrubKind, s: Spring, route: string): Scrubbing => ({
    kind,
    spring: s,
    route,
    from: s.x,
    progress: null,
    across: 0,
  })
  function schedule() {
    if (frameHandle !== undefined) return
    last = performance.now()
    frameHandle = window.requestAnimationFrame(tick)
  }
  function resetRead(field: number, index: number) {
    const layer = layers[field][index]
    if (layer?.dataset.layer !== 'read') return
    const read = layer.querySelector<HTMLElement>('[data-phase="read"]')
    if (read) read.scrollTop = 0
  }

  function idle(targets: Targets) {
    return (
      !opening() &&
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
  function canCallTabs(targets: Targets) {
    return (
      !media?.matches &&
      !document.hidden &&
      targets.openFieldIndex !== null &&
      targets.pointedViewIndex === null
    )
  }
  function clearPulse(s: Spring) {
    window.clearTimeout(pulses.get(s))
    pulses.delete(s)
  }
  function stopTabCall() {
    window.clearTimeout(tabCallTimer)
    tabCallTimer = undefined
    calledViewIndex = null
  }

  function startTabCall(viewCount: number, selectedViewIndex: number) {
    const otherViews = Array.from(
      { length: viewCount },
      (_, index) => index
    ).filter((index) => index !== selectedViewIndex)
    if (otherViews.length === 0) return

    let next = 0
    function showNextTab() {
      if (!canCallTabs(getTargets())) {
        stopTabCall()
        return
      }
      calledViewIndex = otherViews[next++] ?? null
      tabCallTimer =
        calledViewIndex === null
          ? undefined
          : window.setTimeout(showNextTab, ROLL_STEP)
      wake()
    }
    tabCallTimer = window.setTimeout(showNextTab, TABS_START)
  }

  function aimViews(targets: Targets) {
    const { openFieldIndex, pointedViewIndex } = targets
    if (swipe && swipe.route !== routeKey(targets)) {
      // A cancel aimed the wipe at 0; whatever route arrives must finish revealing.
      if (swipe.cancelled && openFieldIndex !== null)
        wipe[openFieldIndex].target = 1
      swipe = null
    }
    const selectedViewIndex = swipe?.to ?? targets.selectedViewIndex ?? 0
    const isOpening = display.fieldIndex !== openFieldIndex
    const isChangingView =
      !isOpening && display.currentViewIndex !== selectedViewIndex
    const tabsEligible = canCallTabs(targets)
    if (isOpening || isChangingView || !tabsEligible) stopTabCall()
    if (openFieldIndex !== null) {
      const active = layers[openFieldIndex]
      if (isOpening || isChangingView) {
        display.previousViewIndex = isOpening
          ? selectedViewIndex
          : display.currentViewIndex
        const reveal = wipe[openFieldIndex]
        reveal.x = isOpening ? 1 : 0
        reveal.target = 1
        reveal.v = 0
        resetRead(openFieldIndex, selectedViewIndex)
      }
      const id = fieldIds[openFieldIndex]
      if (isOpening && tabsEligible && !tabsCalled.has(id)) {
        tabsCalled.add(id)
        startTabCall(active.length, selectedViewIndex)
      }
    }
    display.fieldIndex = openFieldIndex
    display.currentViewIndex = selectedViewIndex
    // A swipe lights its neighbour's moon past halfway.
    const back = swipe?.cancelled || (scrub && (scrub.progress ?? 0) <= 0.5)
    const litViewIndex = swipe && back ? swipe.from : selectedViewIndex
    const labelViewIndex = pointedViewIndex ?? calledViewIndex ?? litViewIndex
    if (isOpening || labelViewIndex !== display.labelViewIndex) {
      display.labelViewIndex = labelViewIndex
      label.x = 0
      label.v = 0
    }
    moon.forEach((s, i) => {
      s.target = Number(
        openFieldIndex !== null &&
          (i === litViewIndex ||
            i === pointedViewIndex ||
            i === calledViewIndex)
      )
    })
    grow.forEach((s, i) => {
      s.target = Number(
        i === openFieldIndex &&
          layers[i].length === 1 &&
          layers[i][selectedViewIndex]?.dataset.layer === 'read'
      )
    })
    play.target = Number(targets.isWatchPlaying)
  }

  function aimFields(
    targets: Targets,
    sceneLayout: Layout,
    fanIsReady: boolean
  ) {
    const { openFieldIndex, previewFieldIndex, isFieldPressed } = targets
    const previewing = openFieldIndex === null && previewFieldIndex !== null
    const aim = targets.isPressing ? TUNING.press : TUNING.point
    for (const s of [leanX, leanY, ...peek, ...link]) [s.k, s.c] = aim
    for (const s of moon)
      [s.k, s.c] = targets.isPressing ? TUNING.press : TUNING.moon
    let previewAmount = 0
    if (previewing && !opening()) previewAmount = isFieldPressed ? 1.5 : 1
    const slot =
      previewFieldIndex === null
        ? undefined
        : sceneLayout.slots[previewFieldIndex]
    if (targets.closingSide) {
      ;[fan.k, fan.c] = TUNING.navigate
      fan.target = 0
    } else {
      ;[fan.k, fan.c] = intro ? TUNING.intro : TUNING.fan
      fan.target = Number(fanIsReady)
    }
    about.target = Number(targets.isBioOpen)
    leanX.target = (slot?.dx ?? 0) * sceneLayout.r * 0.07 * previewAmount
    leanY.target = (slot?.dy ?? 0) * sceneLayout.r * 0.07 * previewAmount
    open.forEach((s, i) => {
      s.target = Number(i === openFieldIndex)
    })
    peek.forEach((s, i) => {
      s.target = i === previewFieldIndex ? previewAmount : 0
    })
    sway.forEach((s, i) => {
      s.target = WINK_SWAY * Number(pulses.has(wink[i]))
    })
    wink.forEach((s) => {
      s.target = Number(pulses.has(s))
    })
    link.forEach((s, i) => {
      s.target = Number(
        openFieldIndex === null &&
          (targets.activeContactIndex === i || pulses.has(s))
      )
    })
  }

  // Runs after the springs are aimed at the route, so the finger and a pin win.
  function holdFinger(targets: Targets, sceneLayout: Layout) {
    const key = routeKey(targets)
    // Any route change drops the finger, and frees a pin so it cannot stick.
    if (scrub?.route !== key) scrub = null
    driftX.target = driftY.target = 0
    if (scrub && scrub.progress !== null && !media?.matches) {
      follow(scrub.spring, grip(scrub, scrub.progress))
      if (scrub.kind === 'open') {
        const slot = sceneLayout.slots[open.indexOf(scrub.spring)]
        const drift = Math.abs(slot.ux) >= Math.abs(slot.uy) ? driftY : driftX
        follow(drift, rubberBand(scrub.across, 0.25 * sceneLayout.r))
      }
    }
    if (pin) {
      if (pin.route === key && pinHolds(pin.value, pin.spring.target))
        pin.spring.target = pin.value
      else pin = null
    }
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
    holdFinger(targets, sceneLayout)
    const key = routeKey(targets)
    const browserAnimated =
      key !== routed && isUATransition(window.location.pathname)
    routed = key
    const moving = advance(
      springs,
      (now - last) / 1000,
      Boolean(
        media?.matches ||
          (firstPaint && targets.openFieldIndex !== null) ||
          browserAnimated
      )
    )
    last = now
    const openIndex = targets.openFieldIndex
    if (swipe?.cancelled && openIndex !== null && wipe[openIndex].x <= 0.001) {
      const reveal = wipe[openIndex]
      display.currentViewIndex = display.previousViewIndex
      reveal.x = reveal.target = 1
      reveal.v = 0
      swipe = null
    }
    sizes ??= measureScene(element, sceneLayout, viewport)
    const activeLayers =
      targets.openFieldIndex === null
        ? undefined
        : layers[targets.openFieldIndex]
    const gallery = activeLayers?.length === 1 ? activeLayers[0] : undefined
    const galleryControlsHeight =
      gallery?.dataset.layer === 'look' ? measureGalleryControls(gallery) : 0
    if (fan.x >= 0.99) faceRevealed = true
    paintScene(
      element,
      viewport,
      sceneLayout,
      fieldIds,
      {
        fan: fan.x,
        faceFan: faceRevealed ? 1 : fan.x,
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

  const finger: Scrub = {
    begin(kind, index) {
      const t = getTargets()
      if (scrub || pin || swipe) return
      const route = routeKey(t)
      if (kind === 'open') {
        const s = open[index ?? -1]
        if (t.openFieldIndex !== null || t.isBioOpen || !s) return
        scrub = grab(kind, s, route)
        // Drops a pressed wedge's peek even when reduced motion sends no moves.
        schedule()
        return
      }
      if (kind === 'phase') {
        const from = t.selectedViewIndex ?? 0
        const field = t.openFieldIndex
        if (field === null || index === undefined || index === from) return
        if (!layers[field][index]) return
        stopTabCall()
        resetRead(field, index)
        display.previousViewIndex = display.currentViewIndex
        display.currentViewIndex = index
        const reveal = wipe[field]
        reveal.x = reveal.target = 0
        reveal.v = 0
        swipe = { from, to: index, route, cancelled: false }
        scrub = grab(kind, reveal, route)
        return
      }
      const s =
        kind === 'bio'
          ? t.isBioOpen
            ? about
            : null
          : open[t.openFieldIndex ?? -1]
      if (s) scrub = grab(kind, s, route)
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
      // Close and bio run against progress; open and a view swipe run with it.
      const direct = swipe || scrub.kind === 'open'
      const { progress } = scrub
      // The lift may beat the next frame: start from the finger, from now.
      if (progress !== null && !snap) follow(scrub.spring, grip(scrub, progress))
      last = performance.now()
      const target = direct ? Number(commit) : commit ? 0 : 1
      release(scrub.spring, target, direct ? velocity : -velocity, snap)
      if (scrub.kind === 'open')
        for (const s of [driftX, driftY]) release(s, 0, 0, snap)
      if (swipe) swipe.cancelled = !commit
      pin = { ...scrub, value: target }
      scrub = null
      wake()
    },
    active: () => scrub !== null || pin !== null || swipe !== null,
    swap(index) {
      if (scrub?.kind !== 'open' || scrub.progress === null) return null
      const past = -(scrub.from + scrub.progress)
      const s = open[index]
      if (past <= 0 || !s || s === scrub.spring) return null
      follow(scrub.spring, 0)
      scrub = grab('open', s, scrub.route)
      schedule()
      return past
    },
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
  const rollCall: number[] = []
  link.forEach((s, i) => {
    const delay = arrival + ROLL_START + i * ROLL_STEP - Date.now()
    if (delay > 0)
      rollCall.push(window.setTimeout(() => pulse(s, ROLL_HOLD), delay))
  })
  if (fanAt > Date.now())
    rollCall.push(window.setTimeout(wake, fanAt - Date.now()))
  // Links speak only in the arrival roll call; idle beats are field winks.
  let next = 0
  const winks = window.setInterval(() => {
    if (!idle(getTargets()) || Date.now() < quietUntil) return
    const index = next++ % wink.length
    if (index !== getTargets().previewFieldIndex) pulse(wink[index], WINK_HOLD)
  }, IDLE_STEP)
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
    if (mounted) remeasure()
  })
  document.fonts?.addEventListener('loadingdone', remeasure)
  window.addEventListener('resize', remeasure)
  document.addEventListener('visibilitychange', wake)
  media?.addEventListener('change', wake)
  function stop() {
    mounted = false
    cancelTick()
    stopTabCall()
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
  return { wake, stop, scrub: finger }
}
