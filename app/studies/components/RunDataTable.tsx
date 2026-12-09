import { useState } from 'react'

export interface RunRow {
  id: string
  gesture: string
  build: 'Default HTML' | 'Pure CSS' | 'My Engine'
  control: string
  controlOk: boolean
  outcome: string
  repeated: string
}

export interface RunPlatformSet<P extends string> {
  id: P
  label: string
  meta: string
  rows: readonly RunRow[]
}

/** Reusable, scannable run-results matrix for interactive studies, with platform toggle and JSON export. */
export function RunDataTable<P extends string>({
  title,
  sets,
  exportData,
  exportFilename = 'study-trace-data.json',
}: {
  title: string
  sets: readonly RunPlatformSet<P>[]
  exportData?: unknown
  exportFilename?: string
}) {
  const [active, setActive] = useState<P>(sets[0].id)
  const [copied, setCopied] = useState(false)
  const current = sets.find((s) => s.id === active) ?? sets[0]

  const copyJson = async () => {
    if (!exportData || !navigator.clipboard) return
    await navigator.clipboard.writeText(JSON.stringify(exportData, null, 2))
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="study-data-card" data-own-touch="true">
      <div className="study-chart-head">
        <span className="study-chart-title">{title}</span>
        <div className="study-data-actions">
          {sets.length > 1 && (
            <div
              className="study-plat-toggle"
              role="group"
              aria-label={title}
              data-index={sets.findIndex((s) => s.id === active)}
            >
              {sets.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={active === s.id}
                  onClick={() => setActive(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
          {exportData !== undefined && (
            <button
              type="button"
              className="study-small-btn"
              onClick={() => void copyJson()}
            >
              {copied
                ? 'Copied JSON'
                : `Copy ${exportFilename.replace('.json', '')}`}
            </button>
          )}
        </div>
      </div>
      <p className="study-chart-sub">{current.meta}</p>
      <div className="study-data-scroll">
        <table className="study-data-table">
          <thead>
            <tr>
              <th>Gesture</th>
              <th>Build</th>
              <th>Stayed in control?</th>
              <th>What happened</th>
              <th>Repeated?</th>
            </tr>
          </thead>
          <tbody>
            {current.rows.map((r) => (
              <tr key={r.id} id={r.id}>
                <td>
                  <strong>{r.gesture}</strong>
                </td>
                <td>
                  <span
                    className={`study-build-pill is-${r.build === 'My Engine' ? 'engine' : r.build === 'Pure CSS' ? 'css' : 'default'}`}
                  >
                    {r.build}
                  </span>
                </td>
                <td className={r.controlOk ? 'is-ok' : 'is-cancel'}>
                  {r.control}
                </td>
                <td>{r.outcome}</td>
                <td className="is-muted">{r.repeated}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
