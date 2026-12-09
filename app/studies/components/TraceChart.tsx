import { useEffect, useRef, useState } from 'react'
import type { ChartConfiguration } from 'chart.js'
import { withColouredLegend } from './legend'

export interface PlatformOption<P extends string> {
  id: P
  label: string
}

export interface ChartGuideItem {
  label: string
  value: string
  tone?: 'default' | 'css' | 'engine' | 'cancel'
}

export interface TraceChartProps<P extends string> {
  title: string
  subtitle: string
  guide?: readonly ChartGuideItem[]
  platforms: readonly PlatformOption<P>[]
  noteFor: (platform: P) => string
  configFor: (platform: P) => ChartConfiguration
}

/** Lazy-loads Chart.js + annotation plugin on the client so SSR and the home bundle stay light. */
export function TraceChart<P extends string>({
  title,
  subtitle,
  guide,
  platforms,
  noteFor,
  configFor,
}: TraceChartProps<P>) {
  const [platform, setPlatform] = useState<P>(platforms[0].id)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const latest = useRef(configFor)
  latest.current = configFor

  useEffect(() => {
    let alive = true
    let destroy: (() => void) | undefined

    async function mount() {
      const [{ Chart, registerables }, { default: annotationPlugin }] =
        await Promise.all([
          import('chart.js'),
          import('chartjs-plugin-annotation'),
        ])
      if (!alive || !canvasRef.current) return
      Chart.register(...registerables, annotationPlugin)
      Chart.defaults.font.family =
        "'Inter Variable', Inter, system-ui, sans-serif"
      Chart.defaults.font.size = 12
      Chart.defaults.color = 'rgba(17, 17, 20, 0.68)'

      const instance = new Chart(
        canvasRef.current,
        withColouredLegend(
          latest.current(platform),
          Chart.defaults.plugins.legend.labels.generateLabels
        )
      )
      destroy = () => instance.destroy()
    }

    void mount()
    return () => {
      alive = false
      destroy?.()
    }
  }, [platform])

  return (
    <div className="study-chart-card" data-own-touch="true">
      <div className="study-chart-head">
        <span className="study-chart-title">{title}</span>
        {platforms.length > 1 && (
          <div
            className="study-plat-toggle"
            role="group"
            aria-label={title}
            data-index={platforms.findIndex((p) => p.id === platform)}
          >
            {platforms.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={platform === p.id}
                onClick={() => setPlatform(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="study-chart-sub">{subtitle}</p>
      {guide && guide.length > 0 && (
        <dl className="study-chart-guide">
          {guide.map((item) => (
            <div key={item.label} className="study-chart-guide-item">
              <dt>
                {item.tone && (
                  <span
                    className={`study-dot tone-${item.tone}`}
                    aria-hidden="true"
                  />
                )}
                {item.label}
              </dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="study-chart-wrap">
        <canvas ref={canvasRef} aria-label={title} role="img" />
      </div>
      <div className="study-chart-note">{noteFor(platform)}</div>
    </div>
  )
}
