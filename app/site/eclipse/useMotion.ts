import {
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react'
import { startSceneMotion, type Scrub, type Targets } from './sceneMotion'

export type { Scrub } from './sceneMotion'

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
): Scrub {
  const current = useRef(targets)
  const refresh = useRef<(() => void) | null>(null)
  const live = useRef<Scrub | null>(null)
  // Stable across renders; delegates to the scene motion of the current effect run.
  const [handle] = useState<Scrub>(() => ({
    begin: (kind, index) => live.current?.begin(kind, index),
    move: (progress, across) => live.current?.move(progress, across),
    end: (commit, velocity) => live.current?.end(commit, velocity),
    active: () => live.current?.active() ?? false,
    swap: (index) => live.current?.swap(index) ?? null,
  }))
  const arrival = useRef<number | null>(null)
  const mounted = useRef(false)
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
    const isSideSwitch = mounted.current
    mounted.current = true
    const motion = startSceneMotion(element, {
      fieldIds,
      getTargets: () => current.current,
      arrival: arrival.current,
      tabsCalled: tabsCalled.current,
      media: preference(),
      sideSwitch: isSideSwitch,
    })
    refresh.current = motion.wake
    live.current = motion.scrub
    return () => {
      refresh.current = null
      live.current = null
      motion.stop()
    }
  }, [root, fieldIds, displayedSide])
  return handle
}
