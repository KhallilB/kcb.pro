import type { Layout } from '@app/eclipse/geometry'
import type { Spring } from '@app/eclipse/spring'
import type { ViewDisplay } from './paint'
import type { Targets } from './sceneMotion'

export function createSceneAims(
  {
    fieldIds, getTargets, tabsCalled, media, wake, rollStep, tabsStart, winkSway,
    layers, display, pulses,
    wipe, moon, label, grow, play,
    fan, about, leanX, leanY, open, peek, sway, wink, link,
  }: {
    fieldIds: string[]
    getTargets: () => Targets
    tabsCalled: Set<string>
    media: MediaQueryList | undefined
    wake: () => void
    rollStep: number
    tabsStart: number
    winkSway: number
    layers: HTMLElement[][]
    display: ViewDisplay
    pulses: Map<Spring, number>
    wipe: Spring[]
    moon: Spring[]
    label: Spring
    grow: Spring[]
    play: Spring
    fan: Spring
    about: Spring
    leanX: Spring
    leanY: Spring
    open: Spring[]
    peek: Spring[]
    sway: Spring[]
    wink: Spring[]
    link: Spring[]
  }
) {
  let tabCallTimer: number | undefined
  let calledViewIndex: number | null = null

  function canCallTabs(targets: Targets) {
    return (
      !media?.matches &&
      !document.hidden &&
      targets.openFieldIndex !== null &&
      targets.pointedViewIndex === null
    )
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
          : window.setTimeout(showNextTab, rollStep)
      wake()
    }
    tabCallTimer = window.setTimeout(showNextTab, tabsStart)
  }

  function aimViews(targets: Targets) {
    const { openFieldIndex, pointedViewIndex } = targets
    const selectedViewIndex = targets.selectedViewIndex ?? 0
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
        reveal.v = 0
        if (active[selectedViewIndex]?.dataset.layer === 'read') {
          const read = active[selectedViewIndex].querySelector<HTMLElement>(
            '[data-phase="read"]'
          )
          if (read) read.scrollTop = 0
        }
      }
      const id = fieldIds[openFieldIndex]
      if (isOpening && tabsEligible && !tabsCalled.has(id)) {
        tabsCalled.add(id)
        startTabCall(active.length, selectedViewIndex)
      }
    }
    display.fieldIndex = openFieldIndex
    display.currentViewIndex = selectedViewIndex
    const labelViewIndex =
      pointedViewIndex ?? calledViewIndex ?? selectedViewIndex
    if (isOpening || labelViewIndex !== display.labelViewIndex) {
      display.labelViewIndex = labelViewIndex
      label.x = 0
      label.v = 0
    }
    moon.forEach((s, i) => {
      s.target = Number(
        openFieldIndex !== null &&
          (i === selectedViewIndex ||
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
    let previewAmount = 0
    if (previewing) previewAmount = isFieldPressed ? 1.5 : 1
    const slot =
      previewFieldIndex === null
        ? undefined
        : sceneLayout.slots[previewFieldIndex]
    fan.target = Number(fanIsReady)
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
      s.target = winkSway * Number(pulses.has(wink[i]))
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

  return { aimViews, aimFields, stopTabCall }
}
