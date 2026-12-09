import { useEffect, useRef, useState, type ReactNode } from 'react'
import { inReach } from '@app/eclipse/controls'
import { release } from '@app/eclipse/scrub'
import { spring, TUNING } from '@app/eclipse/spring'
import type { LabMode } from './mode'
import { useSpringLoop } from './useSpringLoop'

type Outcome = 'activated' | 'slid off' | 'scroll took the touch'

// The browser's own click follows a touch lift; ignore it once we have acted on the lift.
const CLICK_ECHO_MS = 600

interface PressProps {
  mode: LabMode
  reduced: boolean
  onOutcome(outcome: Outcome): void
  children: ReactNode
  className?: string
}

function EngineButton({ reduced, onOutcome, children, className }: PressProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const [press] = useState(() => spring(0, TUNING.press))
  const echoUntil = useRef(0)
  const wake = useSpringLoop({
    springs: [press],
    reduced,
    paint() {
      const el = ref.current
      if (!el) return
      el.style.transform = `scale(${1 - 0.05 * press.x})`
      el.style.setProperty('--press', press.x.toFixed(3))
    },
  })
  const latest = useRef({ onOutcome, reduced, wake })
  useEffect(() => {
    latest.current = { onOutcome, reduced, wake }
  })

  useEffect(() => {
    const el = ref.current!
    let held: { id: number; touch: boolean; rect: DOMRect } | null = null
    const set = (pressed: boolean) => {
      el.dataset.pressed = pressed ? 'true' : 'false'
      release(press, pressed ? 1 : 0, press.v, latest.current.reduced)
      latest.current.wake()
    }
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return
      held = {
        id: e.pointerId,
        touch: e.pointerType !== 'mouse',
        rect: el.getBoundingClientRect(),
      }
      set(true)
    }
    function move(e: PointerEvent) {
      if (!held || e.pointerId !== held.id) return
      const inside = inReach(
        held.rect,
        { x: e.clientX, y: e.clientY },
        held.touch ? undefined : 0
      )
      if (inside !== (el.dataset.pressed === 'true')) set(inside)
    }
    function up(e: PointerEvent) {
      if (!held || e.pointerId !== held.id) return
      const { touch } = held
      const pressed = el.dataset.pressed === 'true'
      held = null
      set(false)
      // Mouse and keyboard activate through click; touch acts on the lift, inside the margin.
      if (!touch) return
      echoUntil.current = e.timeStamp + CLICK_ECHO_MS
      latest.current.onOutcome(pressed ? 'activated' : 'slid off')
    }
    function cancel(e: PointerEvent) {
      if (!held || e.pointerId !== held.id) return
      held = null
      set(false)
      latest.current.onOutcome('scroll took the touch')
    }
    // Captured touches never fire pointerleave, so moves are hit-tested by hand.
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [press])

  return (
    <button
      ref={ref}
      type="button"
      data-lab="press-engine"
      data-pressed="false"
      className={`lab-press lab-press-engine ${className ?? ''}`}
      onClick={(e) => {
        if (e.timeStamp < echoUntil.current) return
        onOutcome('activated')
      }}
    >
      {children}
    </button>
  )
}

export function PressButton(props: PressProps) {
  if (props.mode === 'engine') return <EngineButton {...props} />
  return (
    <button
      type="button"
      data-lab={`press-${props.mode}`}
      className={`lab-press lab-press-${props.mode} ${props.className ?? ''}`}
      onClick={() => props.onOutcome('activated')}
    >
      {props.children}
    </button>
  )
}

const ROW_ACTIONS = ['Reply', 'Forward', 'Flag', 'Move', 'Mute', 'Copy link']

export function PressBench({
  mode,
  reduced,
}: {
  mode: LabMode
  reduced: boolean
}) {
  const [count, setCount] = useState(0)
  const [last, setLast] = useState<Outcome | null>(null)
  const onOutcome = (outcome: Outcome) => {
    setLast(outcome)
    if (outcome === 'activated') setCount((n) => n + 1)
  }
  return (
    <div className="lab-press-bench">
      <PressButton
        mode={mode}
        reduced={reduced}
        onOutcome={onOutcome}
        className="lab-press-primary"
      >
        Press me
      </PressButton>
      <p role="status" data-lab="press-status">
        {`Activated ${count}`}
        {last ? ` · last: ${last}` : ''}
      </p>
      <div className="lab-press-row" aria-label="Row of actions">
        {ROW_ACTIONS.map((label) => (
          <PressButton
            key={`${mode}-${label}`}
            mode={mode}
            reduced={reduced}
            onOutcome={onOutcome}
          >
            {label}
          </PressButton>
        ))}
      </div>
    </div>
  )
}
