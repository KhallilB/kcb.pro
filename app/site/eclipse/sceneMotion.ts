import { spring, TUNING, type Spring } from '@app/eclipse/spring'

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

export function watchSceneMotion(scene: {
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

export function sceneSprings(fieldIds: string[], initialTargets: Targets, intro: boolean) {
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
