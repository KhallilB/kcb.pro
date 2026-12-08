import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
} from 'react'
import {
  advanceBoard,
  canReset,
  flipSwitch,
  linkedTo,
  resetBoard,
  startRun,
  switchCountForBoard,
  type SwitchBoard,
  type Wire,
} from '@app/eclipse/switch-puzzle'
import { SwitchTransfer } from './SwitchTransfer'
import { useReducedMotion } from './useMotion'
import { reportGameEvent } from './report-game-event'
import { kbuiBestScoreKey, rememberBest, savedBest } from './wave-score'
import './switch-game.css'

const VIEW_W = 322
const VIEW_H = 156
const SW_W = 32
const SW_H = 68
const SW_RX = SW_W / 2
const SW_TOP = 26
const SW_BOTTOM = SW_TOP + SW_H
const THUMB_R = 8.2
const THUMB_TRAVEL = SW_H - 2 * SW_RX
const CLEAR_LEAVE_MS = 520
const CLEAR_ADVANCE_MS = 740
const CASCADE_CLEAR_MS = 320

const strokes = {
  back: 'M19 12H5m6-6-6 6 6 6',
  reset: 'M19 12a7 7 0 1 1-2.05-4.95M17 3.5v3.55h-3.55',
}

interface Cascade {
  id: number
  origin: number
  neighbors: number[]
}

interface Props {
  launcher: RefObject<HTMLButtonElement | null>
  onExit(): void
  random?: () => number
}

function formatList(numbers: number[]): string {
  if (numbers.length === 1) return `switch ${numbers[0]}`
  const head = numbers.slice(0, -1).join(', ')
  return `switches ${head} and ${numbers[numbers.length - 1]}`
}

function switchLabel(board: SwitchBoard, index: number): string {
  const neighbors = linkedTo(board, index).map((n) => n + 1)
  return `Switch ${index + 1}, linked to ${formatList(neighbors)}`
}

function switchCenters(count: number): { xs: number[]; pitch: number } {
  const pitch = count === 7 ? 45.5 : Math.min(54, 308 / count)
  const span = (count - 1) * pitch
  const start = (VIEW_W - span) / 2
  const xs = Array.from({ length: count }, (_, i) => start + i * pitch)
  return { xs, pitch }
}

function capTopY(dx: number): number {
  return SW_TOP + SW_RX - Math.sqrt(Math.max(0, SW_RX * SW_RX - dx * dx))
}

function capBottomY(dx: number): number {
  return SW_BOTTOM - SW_RX + Math.sqrt(Math.max(0, SW_RX * SW_RX - dx * dx))
}

// Compute separated attachment offsets on each pill cap so adjacent/shared wires never overlap.
function computeWireAnchors(board: SwitchBoard, xs: readonly number[]) {
  const shortAnchors = new Map<
    string,
    { x1: number; y1: number; x2: number; y2: number }
  >()
  const topLeftCount = new Array<number>(board.switches).fill(0)
  const topRightCount = new Array<number>(board.switches).fill(0)
  for (const [u, v] of board.shortWires) {
    topRightCount[u] += 1
    topLeftCount[v] += 1
  }
  for (const [u, v] of board.shortWires) {
    const dxU = topLeftCount[u] > 0 ? 5.5 : 0
    const dxV = topRightCount[v] > 0 ? -5.5 : 0
    shortAnchors.set(`${u}-${v}`, {
      x1: xs[u] + dxU,
      y1: capTopY(dxU),
      x2: xs[v] + dxV,
      y2: capTopY(dxV),
    })
  }

  // Order wires at each bottom cap so outer (deeper) arches always wrap cleanly outside inner ones.
  const incident: { wireIndex: number; other: number }[][] = Array.from(
    { length: board.switches },
    () => []
  )
  board.longWires.forEach(([u, v], wireIndex) => {
    incident[u].push({ wireIndex, other: v })
    incident[v].push({ wireIndex, other: u })
  })

  const slotDx: Record<string, number> = {}
  for (let i = 0; i < board.switches; i++) {
    const left = incident[i]
      .filter((item) => item.other < i)
      .sort((a, b) => b.other - a.other)
    const right = incident[i]
      .filter((item) => item.other > i)
      .sort((a, b) => b.other - a.other)
    const ordered = [...left, ...right]
    const n = ordered.length
    const step = n <= 1 ? 0 : Math.min(6, 15 / (n - 1))
    ordered.forEach((item, slot) => {
      slotDx[`${item.wireIndex}:${i}`] = (slot - (n - 1) / 2) * step
    })
  }

  const longAnchors = board.longWires.map(([u, v], wireIndex) => {
    const dxU = slotDx[`${wireIndex}:${u}`] ?? 0
    const dxV = slotDx[`${wireIndex}:${v}`] ?? 0
    return {
      x1: xs[u] + dxU,
      y1: capBottomY(dxU),
      x2: xs[v] + dxV,
      y2: capBottomY(dxV),
    }
  })

  return { shortAnchors, longAnchors }
}

function shortWirePath(x1: number, y1: number, x2: number, y2: number): string {
  const archTop = SW_TOP - 17
  return `M ${x1} ${y1} C ${x1} ${archTop} ${x2} ${archTop} ${x2} ${y2}`
}

function longWirePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  level: number
): string {
  const y = SW_BOTTOM + 16 * level
  const dir = x2 > x1 ? 1 : -1
  const drop = y - Math.max(y1, y2)
  const r = Math.min(14, drop * 0.85, Math.abs(x2 - x1) * 0.35)
  return [
    `M ${x1} ${y1}`,
    `L ${x1} ${y - r}`,
    `Q ${x1} ${y} ${x1 + dir * r} ${y}`,
    `L ${x2 - dir * r} ${y}`,
    `Q ${x2} ${y} ${x2} ${y - r}`,
    `L ${x2} ${y2}`,
  ].join(' ')
}

export function SwitchGame({ launcher, onExit, random = Math.random }: Props) {
  const reduced = useReducedMotion()
  const [phase, setPhase] = useState<'flying' | 'revealing' | 'ready'>(() =>
    reduced ? 'ready' : 'flying'
  )
  const [run, setRun] = useState(() => startRun(random))
  const [best, setBest] = useState(() => savedBest(kbuiBestScoreKey))
  const [focusIndex, setFocusIndex] = useState(0)
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  const [cascade, setCascade] = useState<Cascade | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [announcement, setAnnouncement] = useState('')

  const centerSwitchVisual = useRef<SVGGElement>(null)
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([])
  const cascadeSeq = useRef(0)
  const keepRowFocus = useRef(false)
  const keyboardNav = useRef(false)

  const handleReveal = useCallback(() => {
    setPhase((cur) => (cur === 'flying' ? 'revealing' : cur))
  }, [])
  const handleFinish = useCallback(() => setPhase('ready'), [])

  const { xs, pitch } = useMemo(
    () => switchCenters(run.board.switches),
    [run.board.switches]
  )
  const { shortAnchors, longAnchors } = useMemo(
    () => computeWireAnchors(run.board, xs),
    [run.board, xs]
  )
  const centerIdx = Math.floor(run.board.switches / 2)

  const proceedToNextBoard = useCallback(() => {
    setCascade(null)
    setPreviewIndex(null)
    setLeaving(false)
    setRun((current) => {
      if (current.status !== 'cleared') return current
      const next = advanceBoard(current, random)
      setFocusIndex((prev) => Math.min(prev, next.board.switches - 1))
      return next
    })
  }, [random])

  // Move focus into the switch row once entry finishes without triggering wire preview.
  useLayoutEffect(() => {
    if (phase === 'flying') return
    if (
      document.activeElement === launcher.current ||
      document.activeElement === document.body
    ) {
      keyboardNav.current = false
      buttonRefs.current[focusIndex]?.focus({ preventScroll: true })
    }
  }, [phase, focusIndex, launcher])

  // Preserve focus position across board transitions.
  useLayoutEffect(() => {
    if (!keepRowFocus.current) return
    keepRowFocus.current = false
    const clamped = Math.min(focusIndex, run.board.switches - 1)
    buttonRefs.current[clamped]?.focus({ preventScroll: true })
  }, [run.boardNumber, run.board.switches, focusIndex])

  // Clear cascade state once the flip settles so delays never linger.
  useEffect(() => {
    if (!cascade) return
    const timer = window.setTimeout(() => setCascade(null), CASCADE_CLEAR_MS)
    return () => window.clearTimeout(timer)
  }, [cascade])

  // Play the clear wave, glide the solved board out, then bring the next board in.
  useEffect(() => {
    if (run.status !== 'cleared') {
      setLeaving(false)
      return
    }
    const leaveTimer = reduced
      ? undefined
      : window.setTimeout(() => setLeaving(true), CLEAR_LEAVE_MS)
    const advanceTimer = window.setTimeout(() => {
      keepRowFocus.current =
        buttonRefs.current.includes(
          document.activeElement as HTMLButtonElement | null
        ) || document.activeElement === document.body
      proceedToNextBoard()
    }, CLEAR_ADVANCE_MS)
    return () => {
      if (leaveTimer !== undefined) window.clearTimeout(leaveTimer)
      window.clearTimeout(advanceTimer)
    }
  }, [run.status, run.boardNumber, reduced, proceedToNextBoard])

  const handleFlip = useCallback(
    (index: number) => {
      if (phase === 'flying') return
      if (run.status === 'cleared') {
        keepRowFocus.current = true
        proceedToNextBoard()
        return
      }
      const neighbors = linkedTo(run.board, index)
      const next = flipSwitch(run, index)
      if (next === run) return
      cascadeSeq.current += 1
      setCascade({ id: cascadeSeq.current, origin: index, neighbors })
      setRun(next)

      if (next.status === 'cleared') {
        const record = rememberBest(
          Math.max(next.cleared, best),
          kbuiBestScoreKey
        )
        setBest(record)
        reportGameEvent('switch-clear')
        const over = next.moves - next.board.par
        const parNote = over === 0 ? 'at par' : `${over} over par`
        const nextCount = switchCountForBoard(next.boardNumber + 1)
        setAnnouncement(
          `Board ${next.boardNumber} cleared ${parNote}. Next: ${nextCount} switches.`
        )
      } else {
        const onCount = next.switches.filter(Boolean).length
        const moveWord = next.moves === 1 ? 'move' : 'moves'
        setAnnouncement(
          `${onCount} of ${next.board.switches} on. ${next.moves} ${moveWord}, par ${next.board.par}.`
        )
      }
    },
    [phase, run, best, proceedToNextBoard]
  )

  const handleReset = useCallback(() => {
    if (!canReset(run)) return
    reportGameEvent('switch-reset')
    setCascade(null)
    const next = resetBoard(run)
    setRun(next)
    // Return focus to the switch row before the Reset button disables itself.
    buttonRefs.current[focusIndex]?.focus({ preventScroll: true })
    const onCount = next.switches.filter(Boolean).length
    setAnnouncement(
      `Board reset. ${onCount} of ${next.board.switches} on. 0 moves, par ${next.board.par}.`
    )
  }, [run, focusIndex])

  const moveFocus = useCallback(
    (nextIndex: number) => {
      const count = run.board.switches
      const wrapped = ((nextIndex % count) + count) % count
      keyboardNav.current = true
      setFocusIndex(wrapped)
      setPreviewIndex(wrapped)
      buttonRefs.current[wrapped]?.focus({ preventScroll: true })
    },
    [run.board.switches]
  )

  const onGameKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onExit()
        return
      }
      if (run.status === 'cleared') {
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault()
          keepRowFocus.current = true
          proceedToNextBoard()
        }
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        moveFocus(focusIndex - 1)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        moveFocus(focusIndex + 1)
      } else if (event.key === 'Home') {
        event.preventDefault()
        moveFocus(0)
      } else if (event.key === 'End') {
        event.preventDefault()
        moveFocus(run.board.switches - 1)
      } else if (event.key === 'r' || event.key === 'R') {
        event.preventDefault()
        handleReset()
      } else if (/^[1-7]$/.test(event.key)) {
        const idx = Number(event.key) - 1
        if (idx < run.board.switches) {
          event.preventDefault()
          setFocusIndex(idx)
          handleFlip(idx)
        }
      }
    },
    [
      onExit,
      run.status,
      run.board.switches,
      proceedToNextBoard,
      moveFocus,
      focusIndex,
      handleReset,
      handleFlip,
    ]
  )

  const renderWire = (
    wire: Wire,
    kind: 'short' | 'long',
    level: number,
    index: number
  ) => {
    const [u, v] = wire
    const key = `${kind}-${u}-${v}-${index}`
    const isHighlighted =
      previewIndex !== null &&
      run.status === 'playing' &&
      (u === previewIndex || v === previewIndex)

    const anchor =
      kind === 'short' ? shortAnchors.get(`${u}-${v}`)! : longAnchors[index]
    const d =
      kind === 'short'
        ? shortWirePath(anchor.x1, anchor.y1, anchor.x2, anchor.y2)
        : longWirePath(anchor.x1, anchor.y1, anchor.x2, anchor.y2, level)

    let pulsePath: string | null = null
    if (
      !reduced &&
      cascade &&
      run.status !== 'cleared' &&
      (cascade.origin === u || cascade.origin === v)
    ) {
      const fromU = cascade.origin === u
      const fx = fromU ? anchor.x1 : anchor.x2
      const fy = fromU ? anchor.y1 : anchor.y2
      const tx = fromU ? anchor.x2 : anchor.x1
      const ty = fromU ? anchor.y2 : anchor.y1
      pulsePath =
        kind === 'short'
          ? shortWirePath(fx, fy, tx, ty)
          : longWirePath(fx, fy, tx, ty, level)
    }

    return (
      <g key={key}>
        <path
          className="switch-wire"
          pathLength={1}
          data-active={isHighlighted ? 'true' : undefined}
          d={d}
        />
        {pulsePath && (
          <path
            key={`${key}-pulse-${cascade!.id}`}
            className="switch-wire-pulse"
            pathLength={1}
            d={pulsePath}
          />
        )}
      </g>
    )
  }

  return (
    <div
      className="switch-game icon-game"
      data-phase={phase}
      data-status={run.status}
      onKeyDown={onGameKeyDown}
    >
      {phase !== 'ready' && !reduced && (
        <SwitchTransfer
          launcher={launcher}
          target={centerSwitchVisual}
          onReveal={handleReveal}
          onFinish={handleFinish}
        />
      )}

      <div className="switch-hud">
        <button
          type="button"
          className="switch-control"
          aria-label="Back to kbui"
          onClick={onExit}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={strokes.back} />
          </svg>
        </button>

        <div className="switch-center">
          <span
            className="switch-board-label"
            aria-label={`Board ${run.boardNumber}`}
          >
            BOARD {run.boardNumber}
          </span>
          {best > 0 && (
            <span className="switch-best-label" aria-label={`Best ${best}`}>
              BEST {best}
            </span>
          )}
        </div>

        <div className="switch-right">
          <div className="switch-counter">
            <span className="switch-moves" aria-label="Board moves">
              {run.moves}
            </span>
            <span className="switch-par">PAR {run.board.par}</span>
          </div>
          <button
            type="button"
            className="switch-control"
            aria-label="Reset board"
            disabled={!canReset(run)}
            onClick={handleReset}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={strokes.reset} />
            </svg>
          </button>
        </div>
      </div>

      <div
        className="switch-stage"
        onClick={() => {
          if (run.status === 'cleared') {
            keepRowFocus.current = true
            proceedToNextBoard()
          }
        }}
      >
        <div
          key={run.boardNumber}
          className="switch-board-box"
          data-board-enter={phase !== 'flying' ? '' : undefined}
          data-leaving={leaving ? '' : undefined}
        >
          <svg
            className="switch-svg"
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
          >
            {run.board.shortWires.map((wire, i) =>
              renderWire(wire, 'short', 1, i)
            )}
            {run.board.longWires.map((wire, i) =>
              renderWire(wire, 'long', run.board.archLevels[i], i)
            )}
            {run.switches.map((on, index) => {
              const cx = xs[index]
              const x = cx - SW_W / 2
              const isNeighbor =
                !reduced &&
                cascade !== null &&
                cascade.neighbors.includes(index)
              const delayMs = isNeighbor ? 55 : 0
              const enterDelayMs = Math.abs(index - centerIdx) * 28
              const thumbStyle = {
                '--thumb-y': `${on ? 0 : THUMB_TRAVEL}px`,
                '--flip-delay': `${delayMs}ms`,
              } as CSSProperties
              const trackStyle = {
                '--flip-delay': `${delayMs}ms`,
              } as CSSProperties
              const unitStyle = {
                '--enter-delay': `${enterDelayMs}ms`,
                '--clear-delay': `${index * 45}ms`,
              } as CSSProperties

              return (
                <g
                  key={index}
                  ref={index === centerIdx ? centerSwitchVisual : undefined}
                  className="switch-unit"
                  style={unitStyle}
                >
                  <rect
                    className="switch-track"
                    data-on={on ? 'true' : 'false'}
                    style={trackStyle}
                    x={x}
                    y={SW_TOP}
                    width={SW_W}
                    height={SW_H}
                    rx={SW_RX}
                  />
                  <circle
                    className="switch-thumb"
                    data-on={on ? 'true' : 'false'}
                    cx={cx}
                    cy={SW_TOP + SW_RX}
                    r={THUMB_R}
                    style={thumbStyle}
                  />
                </g>
              )
            })}
          </svg>

          <div
            className="switch-hits"
            role="group"
            aria-label="Linked switches"
          >
            {run.switches.map((on, index) => {
              const cx = xs[index]
              const hitWidthPct = (pitch / VIEW_W) * 100
              const leftPct = ((cx - pitch / 2) / VIEW_W) * 100
              const topPct = ((SW_TOP - 4) / VIEW_H) * 100
              const heightPct = ((SW_H + 8) / VIEW_H) * 100

              return (
                <button
                  key={index}
                  ref={(el) => {
                    buttonRefs.current[index] = el
                  }}
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={switchLabel(run.board, index)}
                  tabIndex={focusIndex === index ? 0 : -1}
                  className="switch-hit"
                  style={{
                    left: `${leftPct}%`,
                    width: `${hitWidthPct}%`,
                    top: `${topPct}%`,
                    height: `${heightPct}%`,
                  }}
                  onFocus={() => {
                    setFocusIndex(index)
                    if (keyboardNav.current) setPreviewIndex(index)
                  }}
                  onBlur={() => {
                    setPreviewIndex((cur) => (cur === index ? null : cur))
                  }}
                  onPointerEnter={(event) => {
                    if (event.pointerType !== 'touch') setPreviewIndex(index)
                  }}
                  onPointerLeave={() => {
                    setPreviewIndex((cur) => (cur === index ? null : cur))
                  }}
                  onClick={(event) => {
                    event.stopPropagation()
                    keyboardNav.current = false
                    setFocusIndex(index)
                    handleFlip(index)
                  }}
                />
              )
            })}
          </div>
        </div>
      </div>

      <span className="switch-sr" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  )
}
