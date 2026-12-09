import { useCallback, useLayoutEffect, useRef } from 'react'
import { advance, type Spring } from '@app/eclipse/spring'

interface Loop {
  springs: readonly Spring[]
  paint(): void
  reduced: boolean
  /** Called once each time every spring comes to rest. */
  rest?(): void
}

/** Steps `springs` each frame while any moves; returns `wake`, which restarts the loop. */
export function useSpringLoop(loop: Loop): () => void {
  const latest = useRef(loop)
  useLayoutEffect(() => {
    latest.current = loop
  })
  const wakeRef = useRef(() => {})

  useLayoutEffect(() => {
    let raf: number | undefined
    let timer: number | undefined
    let last = performance.now()
    const cancel = () => {
      if (raf !== undefined) window.cancelAnimationFrame(raf)
      if (timer !== undefined) window.clearTimeout(timer)
      raf = timer = undefined
    }
    const tick = () => {
      cancel()
      const now = performance.now()
      const { springs, paint, reduced, rest } = latest.current
      const moving = advance([...springs], (now - last) / 1000, reduced)
      last = now
      paint()
      if (!moving) return rest?.()
      raf = window.requestAnimationFrame(tick)
      // Background tabs and headless runs can starve rAF; the timer keeps settling honest.
      timer = window.setTimeout(tick, 60)
    }
    wakeRef.current = () => {
      if (raf === undefined) last = performance.now()
      tick()
    }
    latest.current.paint()
    return cancel
  }, [])

  return useCallback(() => wakeRef.current(), [])
}
