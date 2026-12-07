import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { MARKS } from '@app/eclipse/marks'
import { Icon } from './Icon'

interface Props {
  launcher: RefObject<HTMLButtonElement | null>
  water: RefObject<SVGGElement | null>
  onFinish(): void
}

export function WaveTransfer({ launcher, water, onFinish }: Props) {
  const [frame, setFrame] = useState<{
    transform: string
    pose: number
    color: string
  } | null>(null)
  const copy = useRef<SVGSVGElement>(null)
  const strokes = useRef<Animation[]>([])
  const visible = frame !== null
  useLayoutEffect(() => {
    if (!visible) return
    const source = launcher.current?.querySelectorAll('path')
    copy.current?.querySelectorAll('path').forEach((path, index) => {
      const stroke = source?.[index]
      if (!stroke) return
      const transform = getComputedStyle(stroke).transform
      if (transform === 'none') return
      const motion = path.animate([{ transform }, { transform: 'none' }], {
        duration: 180,
        easing: 'ease-out',
        fill: 'both',
      })
      motion.pause()
      motion.currentTime = 0
      strokes.current.push(motion)
    })
    return () => {
      for (const motion of strokes.current) motion.cancel()
      strokes.current = []
    }
  }, [launcher, visible])
  useLayoutEffect(() => {
    const icon = launcher.current?.querySelector('svg')
    const source = icon?.getScreenCTM?.()
    const destination = water.current
    if (!icon || !source || !destination?.getScreenCTM?.()) {
      onFinish()
      return
    }
    const color = getComputedStyle(icon).color
    const start = performance.now()
    let id: number
    function draw(now: number) {
      const target = destination?.getScreenCTM()
      const t = Math.min(1, (now - start) / 480)
      if (!target || t >= 1) {
        onFinish()
        return
      }
      for (const motion of strokes.current) motion.currentTime = now - start
      const u = Math.max(0, (t - 0.08) / 0.92)
      const eased = u * u * (3 - 2 * u)
      const mix = (a: number, b: number) => a + (b - a) * eased
      setFrame({
        transform: `translate(${mix(source!.e, target.e)}px, ${mix(source!.f, target.f)}px) scale(${mix(source!.a, target.a)}, ${mix(source!.d, target.d)})`,
        pose: 0.7 * Math.sin(Math.PI * t) ** 2,
        color,
      })
      id = requestAnimationFrame(draw)
    }
    draw(start)
    return () => cancelAnimationFrame(id)
  }, [launcher, water, onFinish])
  if (!frame) return null
  return createPortal(
    <svg
      ref={copy}
      className="crest-transfer"
      aria-hidden="true"
      viewBox="0 0 520 380"
      style={{ transform: frame.transform, color: frame.color }}
    >
      <Icon def={MARKS.wave} pose={frame.pose} />
    </svg>,
    document.body
  )
}
