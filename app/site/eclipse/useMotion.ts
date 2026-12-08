import {
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type RefObject,
} from 'react'
import { startSceneMotion, type Targets } from './sceneMotion'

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
    const motion = startSceneMotion(element, {
      fieldIds,
      getTargets: () => current.current,
      arrival: arrival.current,
      tabsCalled: tabsCalled.current,
      media: preference(),
    })
    refresh.current = motion.wake
    return () => {
      refresh.current = null
      motion.stop()
    }
  }, [root, fieldIds, displayedSide])
}
