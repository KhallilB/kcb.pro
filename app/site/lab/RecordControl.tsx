import { useEffect, useRef, useState } from 'react'
import {
  startRecording,
  type Recording,
  type Trace,
  type TraceTargets,
} from './recorder'
import { summarize } from './trace-stats'

type LabWindow = Window & { __labTraces?: Trace[] }

export function RecordControl({
  bench,
  mode,
  targets,
}: {
  bench: string
  mode: string
  targets: TraceTargets
}) {
  const recording = useRef<Recording | null>(null)
  const [active, setActive] = useState(false)
  const [trace, setTrace] = useState<Trace | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => () => void recording.current?.stop(), [])

  const toggle = () => {
    if (recording.current) {
      const done = recording.current.stop()
      recording.current = null
      setActive(false)
      setTrace(done)
      const w = window as LabWindow
      ;(w.__labTraces ??= []).push(done)
      return
    }
    setTrace(null)
    setCopied(false)
    recording.current = startRecording(bench, mode, targets)
    setActive(true)
  }

  const json = () => JSON.stringify(trace)
  const download = () => {
    const url = URL.createObjectURL(
      new Blob([json()], { type: 'application/json' })
    )
    const a = document.createElement('a')
    a.href = url
    a.download = `trace-${bench}-${mode}-${trace!.meta.startedAt.replace(/[:.]/g, '-')}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const copy = () =>
    void navigator.clipboard?.writeText(json()).then(() => setCopied(true))

  return (
    <div className="lab-record" data-trace-ignore data-lab={`record-${bench}`}>
      <button
        type="button"
        className="lab-chip lab-record-toggle"
        aria-pressed={active}
        onClick={toggle}
      >
        {active ? 'Stop' : 'Record'}
      </button>
      {trace && (
        <>
          <span className="lab-record-summary" role="status">
            {summarize(trace)}
          </span>
          <button type="button" className="lab-chip" onClick={download}>
            Download JSON
          </button>
          <button type="button" className="lab-chip" onClick={copy}>
            {copied ? 'Copied' : 'Copy JSON'}
          </button>
        </>
      )}
    </div>
  )
}
