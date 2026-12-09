import { useEffect, useState } from 'react'
import { CompareCard } from '../components/CompareCard'
import { LOOP_SECONDS, cadenceFrameAt, syncDeltaAt } from './sampling'
import rawData from './trace-data.json'

const KEYFRAMES = rawData.boundary.fragments.slice(1).map((f) => f.startS)

function glideProgress(t: number): number {
  // Smooth triangle wave: sweeps across and back every 2.5 seconds.
  const phase = (t % 2.5) / 2.5
  return phase < 0.5 ? phase * 2 : (1 - phase) * 2
}

function formatShift(deltaMs: number): string {
  const abs = Math.abs(deltaMs)
  if (abs < 25) return 'In sync (~0 ms)'
  if (abs >= 1000) return `${(abs / 1000).toFixed(1)} s early`
  return `${Math.round(abs)} ms early`
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )
}

export function CadenceCompare() {
  const [playing, setPlaying] = useState(() => !prefersReducedMotion())
  const [slowMo, setSlowMo] = useState(false)
  const [timeS, setTimeS] = useState(1.2)

  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      setTimeS((prev) => (prev + dt * (slowMo ? 0.5 : 1)) % LOOP_SECONDS)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, slowMo])

  const sc = cadenceFrameAt(rawData.cadence.screencast, timeS)
  const tab = cadenceFrameAt(rawData.cadence.tab, timeS)

  const scPct = glideProgress(sc.x) * 82 + 9
  const tabPct = glideProgress(tab.x) * 82 + 9

  return (
    <CompareCard
      title="Feel the frame pacing side by side"
      hint="Both cursors replay the exact timestamps from the 10-second capture. Watch Playwright freeze and jump while tab capture glides."
      action={
        <div className="sc-demo-controls">
          <button
            type="button"
            className="study-small-btn"
            aria-pressed={slowMo}
            onClick={() => setSlowMo((v) => !v)}
          >
            {slowMo ? '0.5× slow-mo (on)' : '0.5× slow-mo'}
          </button>
          <button
            type="button"
            className="study-small-btn"
            onClick={() => setPlaying((v) => !v)}
          >
            {playing ? 'Pause' : 'Play'}
          </button>
        </div>
      }
      left={{
        label: 'Playwright screencast',
        tag: sc.stalled ? `${Math.round(sc.waitMs)} ms pause` : '58.5 fps avg',
        content: (
          <>
            <div className="sc-stage" aria-hidden="true">
              <div className="sc-track" />
              <div
                className={`sc-puck tone-css ${sc.stalled ? 'is-stalled' : ''}`}
                style={{ left: `${scPct}%` }}
              />
              <span className="sc-stage-clock">{timeS.toFixed(1)} s</span>
            </div>
            <div className="study-pane-status">
              Wait: {Math.round(sc.waitMs)} ms · Pauses &gt;50 ms:{' '}
              {sc.pausesSoFar}
            </div>
          </>
        ),
      }}
      right={{
        label: 'Showcast tab capture',
        tag: '60 fps steady',
        content: (
          <>
            <div className="sc-stage" aria-hidden="true">
              <div className="sc-track" />
              <div
                className="sc-puck tone-engine"
                style={{ left: `${tabPct}%` }}
              />
              <span className="sc-stage-clock">{timeS.toFixed(1)} s</span>
            </div>
            <div className="study-pane-status">
              Wait: {Math.round(tab.waitMs)} ms · Pauses &gt;50 ms:{' '}
              {tab.pausesSoFar}
            </div>
          </>
        ),
      }}
    />
  )
}

export function KeyframeSyncCompare() {
  const [scrubS, setScrubS] = useState(10)
  const [beatPhase, setBeatPhase] = useState(0)

  useEffect(() => {
    if (prefersReducedMotion()) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      setBeatPhase(((now - start) % 1000) / 1000)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const rawDelta = syncDeltaAt(rawData.boundary.raw, scrubS)
  const convDelta = syncDeltaAt(rawData.boundary.streamReady, scrubS)

  const clickActive = beatPhase < 0.14
  const flashActiveFor = (deltaMs: number) => {
    // Negative delta means the flash lands early relative to the beat.
    const shifted = (((beatPhase - deltaMs / 1000) % 1) + 1) % 1
    return shifted < 0.22
  }

  const rawFlash = flashActiveFor(rawDelta)
  const convFlash = flashActiveFor(convDelta)

  return (
    <CompareCard
      title="Scrub across the keyframes to watch sync snap"
      hint="Drag the timeline past 27.2 s and 50.3 s. The raw recording keeps the flash on the beat; avconvert jumps ahead twice."
      action={
        <div className="sc-demo-controls">
          <button
            type="button"
            className="study-small-btn"
            aria-pressed={scrubS < KEYFRAMES[0]}
            onClick={() => setScrubS(10)}
          >
            Before keyframes
          </button>
          <button
            type="button"
            className="study-small-btn"
            aria-pressed={scrubS >= KEYFRAMES[0] && scrubS < KEYFRAMES[1]}
            onClick={() => setScrubS(35)}
          >
            After keyframe 1
          </button>
          <button
            type="button"
            className="study-small-btn"
            aria-pressed={scrubS >= KEYFRAMES[1]}
            onClick={() => setScrubS(55)}
          >
            After keyframe 2
          </button>
        </div>
      }
      left={{
        label: 'After avconvert',
        tag: formatShift(convDelta),
        content: (
          <>
            <div className="sc-sync-stage" aria-hidden="true">
              <div
                className={`sc-flash-box tone-css ${convFlash ? 'is-lit' : ''}`}
              >
                {convFlash ? 'FLASH' : 'Video frame'}
              </div>
              <div className={`sc-beat-pill ${clickActive ? 'is-beat' : ''}`}>
                Click beat
              </div>
            </div>
            <div className="study-pane-status">
              At {scrubS.toFixed(1)} s: {formatShift(convDelta)}
            </div>
          </>
        ),
      }}
      right={{
        label: 'Raw recording',
        tag: formatShift(rawDelta),
        content: (
          <>
            <div className="sc-sync-stage" aria-hidden="true">
              <div
                className={`sc-flash-box tone-engine ${rawFlash ? 'is-lit' : ''}`}
              >
                {rawFlash ? 'FLASH' : 'Video frame'}
              </div>
              <div className={`sc-beat-pill ${clickActive ? 'is-beat' : ''}`}>
                Click beat
              </div>
            </div>
            <div className="study-pane-status">
              At {scrubS.toFixed(1)} s: {formatShift(rawDelta)}
            </div>
          </>
        ),
      }}
    >
      <div className="sc-scrubber">
        <div className="sc-scrubber-head">
          <span>Timeline position</span>
          <strong>{scrubS.toFixed(1)} s / 60.0 s</strong>
        </div>
        <div className="sc-scrubber-bar">
          <input
            type="range"
            min={1}
            max={59}
            step={0.5}
            value={scrubS}
            aria-label="Timeline position in seconds"
            onChange={(e) => setScrubS(Number(e.target.value))}
          />
          {KEYFRAMES.map((kf, i) => (
            <span
              key={kf}
              className="sc-kf-tick"
              style={{ left: `${((kf - 1) / 58) * 100}%` }}
              title={`Keyframe ${i + 1} at ${kf.toFixed(1)} s`}
            >
              KF {i + 1}
            </span>
          ))}
        </div>
      </div>
    </CompareCard>
  )
}
