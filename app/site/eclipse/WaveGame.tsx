import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react'
import {
  gateAt,
  laneNames,
  nextGate,
  startRun,
  steer,
  stepRun,
  type Lane,
} from '@app/eclipse/wave-runner'
import { WaveSea } from './WaveSea'
import { WaveTransfer } from './WaveTransfer'
import { useReducedMotion } from './useMotion'
import { markTouchSeen, touchSeen } from './touch-seen'
import { reportGameEvent } from './report-game-event'
import { rememberBest, savedBest } from './wave-score'
import './wave-game.css'

const cueDurationMs = 750
const cueStyle = {
  '--wave-cue-duration': `${cueDurationMs}ms`,
} as CSSProperties
const tickMs = 1000 / 60
const strokes = {
  up: 'M12 19V5m-7 7 7-7 7 7',
  down: 'M12 5v14m-7-7 7 7 7-7',
  back: 'M19 12H5m6-6-6 6 6 6',
  replay: 'M19 12a7 7 0 1 1-2.05-4.95M17 3.5v3.55h-3.55',
  pause: 'M9 5v14m6-14v14',
  resume: 'm8 5 11 7-11 7Z',
}
function Control({
  icon,
  label,
  className,
  onClick,
}: {
  icon: keyof typeof strokes
  label: string
  className?: string
  onClick(): void
}) {
  return (
    <button
      className={className ? `wave-control ${className}` : 'wave-control'}
      type="button"
      aria-label={label}
      onClick={onClick}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={strokes[icon]} />
      </svg>
    </button>
  )
}

interface Props {
  launcher: RefObject<HTMLButtonElement | null>
  onExit(): void
}

export function WaveGame({ launcher, onExit }: Props) {
  const reduced = useReducedMotion()
  const [transferring, setTransferring] = useState(!reduced)
  const entering = transferring && !reduced
  const [touch, setTouch] = useState(
    () =>
      touchSeen() || (window.matchMedia?.('(pointer: coarse)').matches ?? false)
  )
  const [cue, setCue] = useState<'up' | 'down' | 'play'>('up')
  const started = cue === 'play'
  const [paused, setPaused] = useState(false)
  const [run, setRun] = useState(startRun)
  const [best, setBest] = useState(savedBest)
  useEffect(() => {
    const record = rememberBest(Math.max(run.score, best))
    setBest(record)
  }, [run.score, best])
  useEffect(() => {
    if (run.status !== 'hit') return
    reportGameEvent('reef')
    if (!document.hidden) navigator.vibrate?.(15)
  }, [run.status])
  const [settle, setSettle] = useState(0)
  const [replaying, setReplaying] = useState(false)
  const field = useRef<HTMLDivElement>(null)
  const water = useRef<SVGGElement>(null)
  const finishEntry = useCallback(() => setTransferring(false), [])
  const finished = run.status === 'hit'
  const settling = finished && !reduced && settle < 1
  const moving = started && !finished && !paused && !reduced
  const pickup = gateAt(run.gate)

  useLayoutEffect(() => {
    if (
      document.activeElement === launcher.current ||
      document.activeElement === document.body
    )
      field.current?.focus({ preventScroll: true })
  }, [entering, started, finished, launcher])
  useEffect(() => {
    if (entering || started) return
    let down: number, play: number
    function cancel() {
      window.clearTimeout(down)
      window.clearTimeout(play)
    }
    function showCues() {
      cancel()
      setCue('up')
      if (document.hidden) return
      down = window.setTimeout(() => setCue('down'), cueDurationMs)
      play = window.setTimeout(() => {
        reportGameEvent('start-auto')
        setCue('play')
      }, 2 * cueDurationMs)
    }
    showCues()
    document.addEventListener('visibilitychange', showCues)
    return () => {
      cancel()
      document.removeEventListener('visibilitychange', showCues)
    }
  }, [entering, started])
  useEffect(() => {
    if (!started || finished || reduced) return
    const hide = () => {
      if (document.hidden) setPaused(true)
    }
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [started, finished, reduced])
  useEffect(() => {
    if (!moving) return
    let previous = performance.now()
    let remainder = 0
    let id: number
    function ride(now: number) {
      remainder += Math.min(now - previous, 64)
      previous = now
      const ticks = Math.floor(remainder / tickMs)
      remainder -= ticks * tickMs
      if (ticks) setRun((current) => stepRun(current, ticks))
      id = requestAnimationFrame(ride)
    }
    id = requestAnimationFrame(ride)
    return () => cancelAnimationFrame(id)
  }, [moving])

  useEffect(() => {
    if (!settling) return
    const start = performance.now()
    let frame = requestAnimationFrame(advance)
    function advance(now: number) {
      const t = Math.min(1, (now - start) / 720)
      setSettle(t)
      if (t < 1) frame = requestAnimationFrame(advance)
    }
    return () => cancelAnimationFrame(frame)
  }, [settling])

  useEffect(() => {
    if (!replaying) return
    const timer = window.setTimeout(() => setReplaying(false), 360)
    return () => window.clearTimeout(timer)
  }, [replaying])

  function choose(lane: Lane) {
    if (entering || finished) return
    if (!started) reportGameEvent('start-steer')
    setCue('play')
    setRun((current) => {
      const choice = steer(current, lane)
      return reduced || paused ? nextGate(choice, reduced) : choice
    })
  }
  function replay() {
    reportGameEvent('replay')
    setSettle(0)
    setRun(startRun())
    setPaused(false)
    setCue('up')
    if (!reduced) setReplaying(true)
  }

  return (
    <div
      ref={field}
      tabIndex={-1}
      role="group"
      className="crest-game icon-game"
      style={cueStyle}
      aria-label="Waveboard. Collect the rings and dodge the triangles. Play starts after the two cues. Tap or drag across the waves, or use the up and down arrows."
      data-entering={entering || undefined}
      data-settled={(finished && !settling) || undefined}
      data-replaying={replaying || undefined}
      onPointerDownCapture={(e) => {
        if (e.pointerType !== 'touch') return
        markTouchSeen()
        setTouch(true)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          onExit()
          return
        }
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
        e.preventDefault()
        if (e.repeat && (paused || reduced)) return
        const delta = e.key === 'ArrowUp' ? -1 : 1
        choose(Math.max(0, Math.min(2, run.target + delta)) as Lane)
      }}
    >
      <WaveSea
        run={run}
        water={water}
        reducedMotion={reduced}
        settle={settle}
        active={!entering && !finished}
        dragSteer={!reduced && !paused}
        cue={
          touch && !started
            ? cue === 'up'
              ? 0
              : cue === 'down'
                ? 2
                : null
            : null
        }
        onLane={choose}
      />
      {entering ? (
        <WaveTransfer
          launcher={launcher}
          water={water}
          onFinish={finishEntry}
        />
      ) : (
        <>
          <div className="wave-hud">
            <div className="wave-actions">
              <Control icon="back" label="Back to board" onClick={onExit} />
              {finished
                ? !settling && (
                    <Control
                      icon="replay"
                      label="Play again"
                      className="wave-replay"
                      onClick={replay}
                    />
                  )
                : started &&
                  !reduced && (
                    <Control
                      icon={paused ? 'resume' : 'pause'}
                      label={paused ? 'Resume' : 'Pause'}
                      onClick={() => setPaused(!paused)}
                    />
                  )}
            </div>
            {started && (
              <div className="wave-count">
                <span
                  className="wave-best"
                  role="group"
                  aria-label="Personal best"
                >
                  <small>HIGH</small>
                  <span>{best}</span>
                </span>
                <output aria-label="Round score">
                  <span
                    key={run.score}
                    className="wave-digits"
                    data-increment={run.score > 0 || undefined}
                  >
                    <span
                      className="wave-previous"
                      aria-hidden="true"
                      data-digit={run.score - 1}
                    />
                    <span className="wave-current">{run.score}</span>
                  </span>
                </output>
              </div>
            )}
          </div>
          {!started && !touch && (
            <div
              className="wave-cues"
              data-cue={cue}
              role="group"
              aria-label="Steer"
            >
              <Control icon="up" label="Move up" onClick={() => choose(0)} />
              <Control
                icon="down"
                label="Move down"
                onClick={() => choose(2)}
              />
            </div>
          )}
          <span className="wave-reader" role="status">
            {run.status === 'hit'
              ? settling
                ? 'Reef hit.'
                : 'Reef hit. Play again.'
              : `Next ring: ${laneNames[pickup.pearl].toLowerCase()} wave.${pickup.reefs.length ? ' Reef: ' + pickup.reefs.map((lane) => laneNames[lane].toLowerCase()).join(' and ') + '.' : ''}`}
          </span>
        </>
      )}
    </div>
  )
}
