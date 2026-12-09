import type { ChartConfiguration } from 'chart.js'
import type { AnnotationOptions } from 'chartjs-plugin-annotation'
import rawData from './trace-data.json'

export type ChartId = 'cadence' | 'drift' | 'boundary'

export const SINGLE = [{ id: 'take', label: 'Re-run take' }] as const

const COL = {
  screencast: '#F24E2A',
  tab: '#1F2DCB',
  fit: '#111114',
  grid: 'rgba(17, 17, 20, 0.08)',
  guide: 'rgba(17, 17, 20, 0.28)',
}

interface Pt {
  x: number
  y: number
}
interface Fragment {
  startS: number
  summedEndS: number
  samples: number
  maxHoldMs: number
}

const DATA = rawData as {
  cadence: { screencast: Pt[]; tab: Pt[] }
  drift: {
    raw: { points: Pt[]; slopeMsPerMin: number }
    preBoundary: { slopeMsPerMin: number; intercept: number }
  }
  boundary: { raw: Pt[]; streamReady: Pt[]; fragments: Fragment[] }
}

const BOUNDARIES = DATA.boundary.fragments.slice(1).map((f) => f.startS)
const FIRST_BOUNDARY = BOUNDARIES[0]
const fmt = (n: number) => n.toFixed(1)
const signed = (n: number) => `${n < 0 ? '−' : '+'}${Math.abs(n)}`
const ms = (n: number) => `${Math.round(n).toLocaleString('en-US')} ms`

export const CHART_NOTES: Record<ChartId, string> = {
  cadence:
    '10-second test at 1080p: Playwright’s screencast averaged 58.5 fps with 36 pauses over 50 ms. Showcast tab capture held a steady 60 fps with none.',
  drift: `Raw 60-second recording: the ~155 ms baseline is a fixed test delay, so only the slope is drift. Before the first keyframe at ${fmt(FIRST_BOUNDARY)} s, the best fit drifts ${signed(DATA.drift.preBoundary.slopeMsPerMin)} ms per minute; after it, every other flash lands 17 ms later.`,
  boundary: `60-second recording at 30 fps with keyframes at ${BOUNDARIES.map(fmt).join(' s and ')} s. The raw file stays flat, while the avconvert output jumps 667 ms ahead of the music at each keyframe — ending about 1.3 s early.`,
}

const commonPlugins = {
  legend: {
    position: 'top' as const,
    align: 'start' as const,
    labels: {
      color: '#111114',
      usePointStyle: true,
      pointStyle: 'line' as const,
      boxWidth: 20,
      padding: 14,
      font: { size: 12, weight: 600 },
      sort: (
        a: { datasetIndex?: number },
        b: { datasetIndex?: number }
      ) => (a.datasetIndex ?? 0) - (b.datasetIndex ?? 0),
    },
  },
}

function tooltip(
  title: (x: number) => string,
  label: (name: string, y: number) => string
) {
  return {
    mode: 'nearest' as const,
    intersect: false,
    backgroundColor: '#111114',
    titleColor: '#F4F0E8',
    bodyColor: '#F4F0E8',
    borderColor: 'rgba(244, 240, 232, 0.18)',
    borderWidth: 1,
    padding: 10,
    cornerRadius: 8,
    callbacks: {
      title: (items: Array<{ parsed: { x: number | null } }>) => {
        const x = items[0]?.parsed.x
        return x == null ? '' : title(x)
      },
      label: (item: {
        dataset: { label?: string }
        parsed: { y: number | null }
      }) =>
        item.parsed.y == null
          ? ''
          : label(item.dataset.label ?? '', item.parsed.y),
    },
  }
}

const flashLabel = (name: string, y: number) =>
  y < 0
    ? `${name}: flash ${ms(-y)} before its click`
    : `${name}: flash ${ms(y)} after its click`

function keyframeLines(
  position: 'start' | 'end'
): Record<string, AnnotationOptions> {
  return Object.fromEntries(
    BOUNDARIES.map((x, i) => [
      `keyframe${i}`,
      {
        type: 'line',
        xMin: x,
        xMax: x,
        borderColor: COL.guide,
        borderWidth: 1.5,
        borderDash: [4, 4],
        label: {
          display: true,
          content: `Keyframe ${fmt(x)} s`,
          position,
          // Stagger neighbours so labels don't collide on narrow charts.
          yAdjust: i % 2 ? (position === 'end' ? 24 : -24) : 0,
          backgroundColor: '#F4F0E8',
          color: '#111114',
          font: { size: 11, weight: 600 },
        },
      } satisfies AnnotationOptions,
    ])
  )
}

function series(label: string, data: Pt[], color: string, dashed = false) {
  return {
    label,
    data,
    borderColor: color,
    backgroundColor: color,
    borderWidth: dashed ? 1.5 : 2,
    borderDash: dashed ? [5, 5] : [],
    pointRadius: 0,
    pointHoverRadius: 4,
  }
}

const axis = (
  title: string,
  unit: string,
  extra: Record<string, unknown> = {}
) => ({
  type: 'linear' as const,
  title: { display: true, text: title, font: { size: 11 } },
  ticks: {
    maxTicksLimit: 6,
    callback: (v: string | number) =>
      `${Number(v).toLocaleString('en-US').replace('-', '−')} ${unit}`,
  },
  grid: { color: COL.grid },
  ...extra,
})

const base = {
  responsive: true,
  maintainAspectRatio: false,
  parsing: false,
  layout: { padding: { top: 4, right: 8 } },
} as const

export function captureChartConfig(kind: ChartId): ChartConfiguration {
  if (kind === 'cadence') {
    return {
      type: 'line',
      data: {
        datasets: [
          // Higher order draws first, so the steady tab-capture line stays on top.
          {
            ...series(
              'Playwright screencast',
              DATA.cadence.screencast,
              COL.screencast
            ),
            borderWidth: 1.25,
            order: 1,
          },
          {
            ...series('Showcast tab capture', DATA.cadence.tab, COL.tab),
            order: 0,
          },
        ],
      },
      options: {
        ...base,
        scales: {
          x: axis('Time', 's', { min: 0, max: 10, grid: { display: false } }),
          y: axis('Wait', 'ms', { min: 0 }),
        },
        plugins: {
          ...commonPlugins,
          tooltip: tooltip(
            (x) => `${x.toFixed(2)} s into the test`,
            (name, y) => `${name}: waited ${y.toFixed(1)} ms`
          ),
          annotation: {
            annotations: {
              frame: {
                type: 'line',
                yMin: 16.7,
                yMax: 16.7,
                borderColor: COL.guide,
                borderDash: [3, 3],
              },
            },
          },
        },
      },
    }
  }

  if (kind === 'drift') {
    const pts = DATA.drift.raw.points
    const { slopeMsPerMin, intercept } = DATA.drift.preBoundary
    const fitAt = (x: number) => ({
      x,
      y: intercept + (slopeMsPerMin / 60) * x,
    })
    return {
      type: 'line',
      data: {
        datasets: [
          {
            ...series('Each flash', pts, COL.tab),
            pointRadius: 2.5,
            showLine: false,
            order: 1,
          },
          {
            ...series(
              `Best fit (${signed(slopeMsPerMin)} ms per minute)`,
              [fitAt(pts[0].x), fitAt(FIRST_BOUNDARY)],
              COL.fit,
              true
            ),
            borderWidth: 2,
            order: 0,
          },
        ],
      },
      options: {
        ...base,
        scales: {
          x: axis('Time', 's', { min: 0, max: 47, grid: { display: false } }),
          y: axis('Flash after click', 'ms', {
            suggestedMin: 140,
            suggestedMax: 180,
          }),
        },
        plugins: {
          ...commonPlugins,
          legend: {
            ...commonPlugins.legend,
            labels: {
              ...commonPlugins.legend.labels,
              boxHeight: 7,
            },
          },
          tooltip: tooltip(
            (x) => `${x.toFixed(1)} s into the take`,
            flashLabel
          ),
          annotation: { annotations: keyframeLines('start') },
        },
      },
    }
  }

  return {
    type: 'line',
    data: {
      datasets: [
        {
          ...series('Raw recording', DATA.boundary.raw, COL.tab),
          pointRadius: 2,
        },
        {
          ...series(
            'After avconvert',
            DATA.boundary.streamReady,
            COL.screencast
          ),
          pointRadius: 2,
        },
      ],
    },
    options: {
      ...base,
      scales: {
        x: axis('Time', 's', { min: 0, max: 60, grid: { display: false } }),
        y: axis('Flash after click', 'ms', { max: 900 }),
      },
      plugins: {
        ...commonPlugins,
        tooltip: tooltip((x) => `${x.toFixed(1)} s into the take`, flashLabel),
        annotation: { annotations: keyframeLines('end') },
      },
    },
  }
}
