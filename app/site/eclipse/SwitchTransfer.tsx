import { useLayoutEffect, useRef, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { MARKS } from '@app/eclipse/marks'
import { Icon } from './Icon'

interface Props {
  launcher: RefObject<HTMLButtonElement | null>
  target: RefObject<SVGGElement | null>
  onReveal(): void
  onFinish(): void
}

const FLIGHT_MS = 280
const REVEAL_AT_MS = 210

export function SwitchTransfer({
  launcher,
  target,
  onReveal,
  onFinish,
}: Props) {
  const ghostRef = useRef<SVGSVGElement>(null)

  useLayoutEffect(() => {
    const ghost = ghostRef.current
    const icon = launcher.current?.querySelector('svg')
    const sourceRect = icon?.getBoundingClientRect?.()
    const destRect = target.current?.getBoundingClientRect?.()
    if (
      !ghost ||
      !icon ||
      !sourceRect ||
      !destRect ||
      sourceRect.width === 0 ||
      destRect.width === 0 ||
      typeof ghost.animate !== 'function'
    ) {
      onReveal()
      onFinish()
      return
    }

    const startColor = getComputedStyle(icon).color
    const sx = sourceRect.left + sourceRect.width / 2
    const sy = sourceRect.top + sourceRect.height / 2
    const dx = destRect.left + destRect.width / 2
    const dy = destRect.top + destRect.height / 2
    const startScale = sourceRect.width / 520
    const endScale = destRect.height / 492

    const from = `translate(${sx}px, ${sy}px) rotate(0deg) scale(${startScale}) translate(-260px, -190px)`
    const to = `translate(${dx}px, ${dy}px) rotate(-90deg) scale(${endScale}) translate(-260px, -190px)`

    const flight = ghost.animate(
      [
        { transform: from, color: startColor, opacity: 1, offset: 0 },
        { color: '#F4F0E8', opacity: 1, offset: 0.72 },
        { transform: to, color: '#F4F0E8', opacity: 0, offset: 1 },
      ],
      {
        duration: FLIGHT_MS,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      }
    )

    const revealTimer = window.setTimeout(onReveal, REVEAL_AT_MS)
    const doneTimer = window.setTimeout(onFinish, FLIGHT_MS)
    return () => {
      window.clearTimeout(revealTimer)
      window.clearTimeout(doneTimer)
      flight.cancel()
    }
  }, [launcher, target, onReveal, onFinish])

  return createPortal(
    <svg
      ref={ghostRef}
      className="switch-transfer"
      aria-hidden="true"
      viewBox="0 0 520 380"
    >
      <Icon def={MARKS.switch} pose={1} />
    </svg>,
    document.body
  )
}
