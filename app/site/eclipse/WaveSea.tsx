import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from 'react'
import {
  reefPose,
  reefPath,
  riderPosition,
  riderRadius,
  ringPose,
} from '@app/eclipse/wave-items'
import { MARKS, waveLanes } from '@app/eclipse/marks'
import {
  boatX,
  nearbyGates,
  courseWaves,
  landingTicks,
  landingWeight,
  laneAt,
  laneNames,
  steerLane,
  lanes,
  type Lane,
  type Run,
} from '@app/eclipse/wave-runner'

const DRAG_START_PX = 16

function sizeAtWaveTip(x: number) {
  const edge = Math.max(0, Math.min(1, (500 - x) / 32, (x - 20) / 32))
  return edge * edge * (3 - 2 * edge)
}

interface Props {
  run: Run
  water: RefObject<SVGGElement | null>
  reducedMotion: boolean
  settle: number
  active: boolean
  dragSteer: boolean
  cue?: Lane | null
  onLane(lane: Lane): void
}

export function WaveSea({
  run,
  water,
  reducedMotion,
  settle,
  active,
  dragSteer,
  cue = null,
  onLane,
}: Props) {
  const handledByPointer = useRef(false)
  const clearHandled = useRef(0)
  const pressed = useRef<{
    id: number
    lane: Lane
    x: number
    y: number
    at: number
    dragging: boolean
  } | null>(null)
  const [held, setHeld] = useState<Lane | null>(null)
  const clearHeld = useRef(0)
  const svg = useRef<SVGSVGElement>(null)
  useEffect(
    () => () => {
      window.clearTimeout(clearHandled.current)
      window.clearTimeout(clearHeld.current)
    },
    []
  )
  const releaseNow = useRef<(pointerId: number) => void>(() => {})
  useEffect(() => {
    // A lift outside the svg, after a refused capture, still ends the press.
    const lift = (e: globalThis.PointerEvent) => releaseNow.current(e.pointerId)
    window.addEventListener('pointerup', lift)
    window.addEventListener('pointercancel', lift)
    return () => {
      window.removeEventListener('pointerup', lift)
      window.removeEventListener('pointercancel', lift)
    }
  }, [])
  function seaY(e: PointerEvent<SVGSVGElement>) {
    const matrix = e.currentTarget.getScreenCTM?.()?.inverse()
    return matrix
      ? matrix.b * e.clientX + matrix.d * e.clientY + matrix.f
      : null
  }
  function release(pointerId: number) {
    if (pressed.current?.id !== pointerId) return
    // The flash lasts at least 150 ms from the press, however short the tap.
    window.clearTimeout(clearHeld.current)
    clearHeld.current = window.setTimeout(
      () => setHeld(null),
      Math.max(0, 150 - (Date.now() - pressed.current.at))
    )
    pressed.current = null
    if (svg.current?.hasPointerCapture?.(pointerId))
      svg.current.releasePointerCapture(pointerId)
    // A press that never clicks (drag, cancel) must not swallow a later click.
    window.clearTimeout(clearHandled.current)
    clearHandled.current = window.setTimeout(
      () => (handledByPointer.current = false),
      400
    )
  }
  releaseNow.current = release
  const { distance, landing, gate } = run
  const waves = useMemo(
    () => courseWaves({ distance, landing, gate }, reducedMotion, settle),
    [distance, landing, gate, reducedMotion, settle]
  )
  const tracks = waves.map((wave) => wave.track)
  const rider = riderPosition(tracks, run.rail, boatX)
  const contact =
    landing && !reducedMotion && run.status === 'riding'
      ? Math.max(0, 1 - 3 * Math.abs(run.rail - landing.lane))
      : 0
  const rebound =
    landing && landing.age > 6
      ? Math.sin((Math.PI * (landing.age - 6)) / (landingTicks - 6)) ** 2
      : 0
  const squash = 1 + contact * (0.105 * rebound - 0.23 * landingWeight(landing))
  const riderY = rider.y + riderRadius * (1 - squash)
  const ending = run.status === 'hit'
  const showItems = !ending || (!reducedMotion && settle < 1)
  return (
    <svg
      ref={svg}
      className="crest-water"
      viewBox="-34 -68 588 438"
      role="group"
      aria-label="Choose a wave"
      onPointerDown={(e) => {
        if (!active || !e.isPrimary || e.button !== 0) return
        const y = seaY(e)
        if (y === null) return
        const lane = laneAt(y)
        // Keeps a press from moving focus, so no focus box and keys still steer.
        e.preventDefault()
        window.clearTimeout(clearHandled.current)
        window.clearTimeout(clearHeld.current)
        handledByPointer.current = true
        pressed.current = {
          id: e.pointerId,
          lane,
          x: e.clientX,
          y: e.clientY,
          at: Date.now(),
          dragging: false,
        }
        setHeld(lane)
        onLane(lane)
        // A synthetic or lifted pointer can refuse capture; steering already happened.
        try {
          e.currentTarget.setPointerCapture?.(e.pointerId)
        } catch {
          /* no active pointer */
        }
      }}
      onPointerMove={(e) => {
        const press = pressed.current
        if (!press || press.id !== e.pointerId || !dragSteer) return
        if (
          !press.dragging &&
          Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_START_PX
        )
          return
        press.dragging = true
        const y = seaY(e)
        if (y === null) return
        const lane = steerLane(y, press.lane)
        if (lane === press.lane) return
        press.lane = lane
        setHeld(lane)
        onLane(lane)
      }}
      // A tap's compatibility mousedown would still focus a lane in some engines.
      onMouseDown={(e) => e.preventDefault()}
      onPointerUp={(e) => release(e.pointerId)}
      onPointerCancel={(e) => release(e.pointerId)}
      onLostPointerCapture={(e) => release(e.pointerId)}
    >
      <g
        ref={water}
        data-icon=""
        fill="none"
        stroke="currentColor"
        strokeWidth={MARKS.wave.weight}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {waves.map((curve, lane) => (
          <path key={lane} d={curve.path} />
        ))}
      </g>
      {showItems && (
        <g aria-hidden="true">
          {ending && (
            <circle
              className="wave-impact-ring"
              cx={rider.x + riderRadius}
              cy={riderY}
              r={6 + 37 * settle}
              opacity={0.8 * (1 - settle) ** 2}
              fill="none"
              stroke="currentColor"
              strokeWidth={3 - settle}
            />
          )}
          <ellipse
            key={run.score}
            className="wave-rider"
            data-fed={run.score > 0 || undefined}
            data-hit={run.status === 'hit' || undefined}
            cx={rider.x}
            cy={riderY}
            rx={riderRadius / squash}
            ry={riderRadius * squash}
            fill="currentColor"
          />
          {nearbyGates(gate).map((item) => {
            const { index } = item
            const x = item.x - run.distance
            const track = tracks[item.pearl]
            const ringX = track.rollingX(x, boatX)
            const ringSize = sizeAtWaveTip(ringX)
            const reefSize = sizeAtWaveTip(x)
            if (!ringSize && (!reefSize || !item.reefs.length)) return null
            const caught = run.lastCollectedGate === index
            const rolling = ringPose(track, ringX)
            const ring = caught ? { x: rider.x, y: riderY } : rolling
            return (
              <g key={item.x}>
                {ringSize > 0 && (
                  <circle
                    className="wave-ring"
                    data-caught={caught || undefined}
                    data-leaving={(ending && !caught) || undefined}
                    cx={ring.x}
                    cy={ring.y}
                    pathLength="100"
                    strokeDasharray="86 14"
                    strokeLinecap="round"
                    transform={
                      caught || reducedMotion
                        ? undefined
                        : `rotate(${rolling.rotation} ${ring.x} ${ring.y})`
                    }
                    opacity={ringSize}
                    r={13 * ringSize}
                    fill="var(--accent)"
                    stroke="currentColor"
                    strokeWidth={6 * ringSize}
                  />
                )}
                {reefSize > 0 &&
                  item.reefs.map((lane) => {
                    const reef = reefPose(tracks[lane], x)
                    const struck = index === run.gate && lane === run.hitLane
                    return (
                      <g
                        key={lane}
                        opacity={reefSize}
                        transform={`translate(${reef.x} ${reef.y}) rotate(${reef.rotation}) scale(${reefSize})`}
                      >
                        <path
                          className="wave-reef"
                          data-struck={struck || undefined}
                          data-leaving={(ending && !struck) || undefined}
                          d={reefPath}
                          fill="currentColor"
                          stroke="currentColor"
                          strokeWidth="4"
                          strokeLinejoin="round"
                        />
                      </g>
                    )
                  })}
              </g>
            )
          })}
        </g>
      )}
      <g>
        {lanes.map((lane) => (
          <rect
            key={lane}
            className="sea-hit"
            role="button"
            tabIndex={active ? 0 : -1}
            aria-label={`Ride the ${laneNames[lane].toLowerCase()} wave`}
            aria-pressed={run.target === lane}
            aria-disabled={!active}
            data-held={held === lane || undefined}
            data-cue={cue === lane || undefined}
            x="6"
            y={waveLanes[lane].baseline - 66}
            width="508"
            height="112"
            onClick={() => {
              if (handledByPointer.current) {
                handledByPointer.current = false
                return
              }
              if (active) onLane(lane)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                if (active) onLane(lane)
              }
            }}
          />
        ))}
      </g>
      {cue !== null && (
        <circle
          className="wave-tap"
          aria-hidden="true"
          cx="260"
          cy={waveLanes[cue].baseline - 10}
          r="16"
        />
      )}
    </svg>
  )
}
