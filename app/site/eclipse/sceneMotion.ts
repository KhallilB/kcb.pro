import type { Spring } from '@app/eclipse/spring'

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
