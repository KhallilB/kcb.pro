import type { ChartConfiguration } from 'chart.js'
import type { AnnotationOptions } from 'chartjs-plugin-annotation'
import rawData from './trace-data.json'

export type Platform = 'android' | 'ios'
export type BenchId = 'press' | 'sheet' | 'throw' | 'swipe' | 'morph'

export const PLATFORMS = [
  { id: 'android', label: 'Chrome Android' },
  { id: 'ios', label: 'iOS Safari' },
] as const

const COL = {
  stock: 'rgba(17, 17, 20, 0.36)',
  platform: '#F24E2A',
  engine: '#1F2DCB',
  cancel: '#D92D20',
  grid: 'rgba(17, 17, 20, 0.08)',
  guide: 'rgba(17, 17, 20, 0.22)',
}

interface Pt {
  x: number
  y: number
}
interface SeriesSet {
  stock: Pt[]
  platform: Pt[]
  engine: Pt[]
}

const DATA = rawData as {
  press: Record<Platform, { xMax: number; series: SeriesSet; cancels: Partial<Record<keyof SeriesSet, number>> }>
  sheet: Record<Platform, { xMax: number; series: SeriesSet; cancels: Partial<Record<keyof SeriesSet, Pt>> }>
  throw: Record<Platform, { series: SeriesSet }>
  swipe: Record<Platform, { xMax: number; armDist: number; series: SeriesSet; cancels: Partial<Record<keyof SeriesSet, number>> }>
  morph: Record<Platform, { xMax: number; series: SeriesSet; cancels: Partial<Record<keyof SeriesSet, number>> }>
}

export const TRACE_NOTES: Record<BenchId, Record<Platform, string>> = {
  press: {
    android:
      'Chrome Android: Default HTML lost the touch at 264 ms. Pure CSS and My Engine both stayed pressed, but only My Engine fired on lift.',
    ios: 'iOS Safari: Pure CSS and My Engine both stayed pressed to 95%, but only My Engine fired after the slide.',
  },
  sheet: {
    android:
      'Chrome Android: the browser took over Pure CSS at 7 ms. My Engine kept tracking all 9 drags with zero cutoffs.',
    ios: 'iOS Safari: the browser took over Pure CSS 35 ms into the flick. My Engine kept tracking all 7 drags with zero cutoffs.',
  },
  throw: {
    android:
      'Chrome Android: same diagonal flick on all three. Default HTML and Pure CSS dropped to bottom left; My Engine coasted to top left.',
    ios: 'iOS Safari: same diagonal flick on all three. Default HTML and Pure CSS dropped to bottom left; My Engine coasted to top left.',
  },
  swipe: {
    android:
      'Chrome Android: the browser took over Pure CSS at 10 ms and stopped at 88 px. My Engine crossed the arm line and archived the row.',
    ios: 'iOS Safari: the browser took over Pure CSS at 30 ms and stopped at 88 px. My Engine crossed the arm line and archived the row.',
  },
  morph: {
    android:
      'Chrome Android: Default HTML and Pure CSS lost the touch at 6 ms and stayed stuck at 0 px. My Engine followed the pull to 375 px and closed.',
    ios: 'iOS Safari: Default HTML and Pure CSS stayed stuck at 0 px until someone tapped Close. My Engine followed the pull to 367 px and closed.',
  },
}

function makeDatasets(series: SeriesSet, fillEngine = false) {
  return [
    {
      label: 'Default HTML',
      data: series.stock,
      borderColor: COL.stock,
      backgroundColor: COL.stock,
      borderWidth: 2,
      borderDash: [5, 5],
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0.15,
    },
    {
      label: 'Pure CSS',
      data: series.platform,
      borderColor: COL.platform,
      backgroundColor: COL.platform,
      borderWidth: 2.5,
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0.15,
    },
    {
      label: 'My Engine',
      data: series.engine,
      borderColor: COL.engine,
      backgroundColor: fillEngine ? 'rgba(31,45,203,0.10)' : COL.engine,
      fill: fillEngine ? 'origin' : false,
      borderWidth: 3,
      pointRadius: 0,
      pointHoverRadius: 4.5,
      tension: 0.15,
    },
  ]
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
    },
  },
  tooltip: {
    mode: 'nearest' as const,
    intersect: false,
    backgroundColor: '#111114',
    titleColor: '#F4F0E8',
    bodyColor: '#F4F0E8',
    borderColor: 'rgba(244, 240, 232, 0.18)',
    borderWidth: 1,
    padding: 10,
    cornerRadius: 8,
  },
}

function makeTooltip(
  titleFn: (x: number) => string,
  labelFn: (name: string, x: number, y: number) => string
) {
  return {
    ...commonPlugins.tooltip,
    callbacks: {
      title: (items: Array<{ parsed: { x: number | null } }>) => {
        const x = items[0]?.parsed.x
        return x == null ? '' : titleFn(x)
      },
      label: (ctx: {
        dataset: { label?: string }
        parsed: { x: number | null; y: number | null }
      }) => {
        const x = ctx.parsed.x ?? 0
        const y = ctx.parsed.y ?? 0
        return ` ${labelFn(ctx.dataset.label ?? '', x, y)}`
      },
    },
  }
}

export function traceChartConfig(
  kind: BenchId,
  plat: Platform
): ChartConfiguration {
  if (kind === 'press') {
    const d = DATA.press[plat]
    const annotations: Record<string, AnnotationOptions> = {
      pressedBand: {
        type: 'box',
        yMin: 94.6,
        yMax: 95.4,
        backgroundColor: 'rgba(31, 45, 203, 0.08)',
        borderWidth: 0,
      },
    }
    if (d.cancels.stock != null) {
      const nearLeft = d.cancels.stock < d.xMax * 0.35
      annotations.cancelLine = {
        type: 'line',
        xMin: d.cancels.stock,
        xMax: d.cancels.stock,
        borderColor: COL.cancel,
        borderWidth: 1.5,
        borderDash: [4, 4],
        label: {
          display: true,
          content: `Default HTML cut off (${d.cancels.stock} ms)`,
          position: 'start',
          xAdjust: nearLeft ? 78 : 0,
          yAdjust: 8,
          backgroundColor: '#fef2f2',
          color: '#b42318',
          padding: { x: 6, y: 3 },
          borderRadius: 4,
          font: { size: 11, weight: 600 },
        },
      }
    }
    return {
      type: 'line',
      data: { datasets: makeDatasets(d.series) },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        parsing: false,
        layout: { padding: { top: 4, right: 8 } },
        scales: {
          x: {
            type: 'linear',
            min: 0,
            max: d.xMax,
            title: { display: true, text: 'Time (ms)', font: { size: 11 } },
            ticks: { maxTicksLimit: 5, callback: (v) => `${v} ms` },
            grid: { display: false },
          },
          y: {
            min: 94,
            max: 100.8,
            title: { display: true, text: 'Button size', font: { size: 11 } },
            ticks: {
              stepSize: 2.5,
              callback: (v) =>
                v === 100 ? 'Rest (100%)' : v === 95 ? 'Pressed (95%)' : `${v}%`,
            },
            grid: { color: COL.grid },
          },
        },
        plugins: {
          ...commonPlugins,
          tooltip: makeTooltip(
            (x) => `${Math.round(x)} ms into touch`,
            (name, _x, y) =>
              `${name}: ${y.toFixed(1)}%${y <= 96 ? ' (pressed)' : ' (rest)'}`
          ),
          annotation: { annotations },
        },
      },
    }
  }

  if (kind === 'sheet') {
    const d = DATA.sheet[plat]
    const annotations: Record<string, AnnotationOptions> = {
      peek: {
        type: 'line',
        yMin: 25,
        yMax: 25,
        borderColor: COL.guide,
        borderDash: [3, 3],
        borderWidth: 1,
      },
      half: {
        type: 'line',
        yMin: 55,
        yMax: 55,
        borderColor: COL.guide,
        borderDash: [3, 3],
        borderWidth: 1,
      },
      full: {
        type: 'line',
        yMin: 90,
        yMax: 90,
        borderColor: COL.guide,
        borderDash: [3, 3],
        borderWidth: 1,
      },
    }
    if (d.cancels.platform) {
      const nearLeft = d.cancels.platform.x < d.xMax * 0.35
      annotations.cssCancel = {
        type: 'line',
        xMin: d.cancels.platform.x,
        xMax: d.cancels.platform.x,
        borderColor: COL.cancel,
        borderWidth: 1.5,
        borderDash: [4, 4],
        label: {
          display: true,
          content: `Browser took over (${d.cancels.platform.x} ms)`,
          position: 'end',
          xAdjust: nearLeft ? 78 : 0,
          yAdjust: -10,
          backgroundColor: '#fef2f2',
          color: '#b42318',
          padding: { x: 6, y: 3 },
          borderRadius: 4,
          font: { size: 11, weight: 600 },
        },
      }
    }
    return {
      type: 'line',
      data: { datasets: makeDatasets(d.series) },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        parsing: false,
        layout: { padding: { top: 4, right: 8 } },
        scales: {
          x: {
            type: 'linear',
            min: 0,
            max: d.xMax,
            title: { display: true, text: 'Time (ms)', font: { size: 11 } },
            ticks: { maxTicksLimit: 5, callback: (v) => `${v} ms` },
            grid: { display: false },
          },
          y: {
            min: 20,
            max: 96,
            title: { display: true, text: 'Sheet height', font: { size: 11 } },
            afterBuildTicks: (axis) => {
              axis.ticks = [{ value: 25 }, { value: 55 }, { value: 90 }]
            },
            ticks: {
              callback: (v) =>
                v === 25
                  ? 'Peek (25%)'
                  : v === 55
                    ? 'Half (55%)'
                    : v === 90
                      ? 'Full (90%)'
                      : `${v}%`,
            },
            grid: { color: COL.grid },
          },
        },
        plugins: {
          ...commonPlugins,
          tooltip: makeTooltip(
            (x) => `${Math.round(x)} ms into flick`,
            (name, _x, y) => `${name}: ${Math.round(y)}% of screen`
          ),
          annotation: { annotations },
        },
      },
    }
  }

  if (kind === 'throw') {
    const d = DATA.throw[plat]
    const engEnd = d.series.engine.at(-1)!
    const cssEnd = d.series.platform.at(-1)!
    return {
      type: 'scatter',
      data: {
        datasets: makeDatasets(d.series).map((ds) => ({
          ...ds,
          showLine: true,
          pointRadius: 0,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        parsing: false,
        layout: { padding: { top: 8, right: 12 } },
        scales: {
          x: {
            type: 'linear',
            min: -260,
            max: 35,
            title: {
              display: true,
              text: 'Left ←   Screen position   → Right',
              font: { size: 11 },
            },
            ticks: {
              maxTicksLimit: 5,
              callback: (v) =>
                v === 0 ? 'Start' : `${Math.abs(Number(v))} px left`,
            },
            grid: { color: COL.grid },
          },
          y: {
            type: 'linear',
            min: -35,
            max: 335,
            title: { display: true, text: 'Moved up (px)', font: { size: 11 } },
            ticks: {
              maxTicksLimit: 5,
              callback: (v) => (v === 0 ? 'Bottom' : `${v} px`),
            },
            grid: { color: COL.grid },
          },
        },
        plugins: {
          ...commonPlugins,
          tooltip: makeTooltip(
            () => 'Tile position',
            (name, x, y) =>
              `${name}: ${Math.round(Math.abs(x))} px left, ${Math.round(Math.max(0, y))} px up`
          ),
          annotation: {
            annotations: {
              topLeft: {
                type: 'point',
                xValue: engEnd.x,
                yValue: engEnd.y,
                radius: 6,
                backgroundColor: COL.engine,
                borderColor: '#ffffff',
                borderWidth: 2,
              },
              topLeftLabel: {
                type: 'label',
                xValue: engEnd.x,
                yValue: engEnd.y,
                position: { x: 'start', y: 'center' },
                xAdjust: 12,
                yAdjust: 0,
                content: 'Top left · My Engine',
                backgroundColor: '#eef0ff',
                color: '#1F2DCB',
                padding: { x: 6, y: 3 },
                borderRadius: 4,
                font: { size: 11, weight: 600 },
              },
              botLeft: {
                type: 'point',
                xValue: cssEnd.x,
                yValue: cssEnd.y,
                radius: 6,
                backgroundColor: COL.platform,
                borderColor: '#ffffff',
                borderWidth: 2,
              },
              botLeftLabel: {
                type: 'label',
                xValue: cssEnd.x,
                yValue: cssEnd.y,
                position: { x: 'start', y: 'end' },
                xAdjust: 12,
                yAdjust: -8,
                content: 'Bottom left · Pure CSS',
                backgroundColor: '#fff1ed',
                color: '#c23616',
                padding: { x: 6, y: 3 },
                borderRadius: 4,
                font: { size: 11, weight: 600 },
              },
              startPt: {
                type: 'point',
                xValue: 0,
                yValue: 0,
                radius: 5,
                backgroundColor: '#111114',
              },
              startLabel: {
                type: 'label',
                xValue: 0,
                yValue: 0,
                position: { x: 'end', y: 'end' },
                xAdjust: -10,
                yAdjust: -8,
                content: 'Start',
                backgroundColor: '#111114',
                color: '#F4F0E8',
                padding: { x: 6, y: 2 },
                borderRadius: 4,
                font: { size: 10, weight: 600 },
              },
            },
          },
        },
      },
    }
  }

  if (kind === 'swipe') {
    const d = DATA.swipe[plat]
    const annotations: Record<string, AnnotationOptions> = {
      armedZone: {
        type: 'box',
        yMin: d.armDist,
        yMax: 390,
        backgroundColor: 'rgba(31, 45, 203, 0.06)',
        borderWidth: 0,
      },
      armLine: {
        type: 'line',
        yMin: d.armDist,
        yMax: d.armDist,
        borderColor: COL.engine,
        borderDash: [4, 4],
        borderWidth: 1.4,
        label: {
          display: true,
          content: 'Halfway · Armed to archive',
          position: 'end',
          xAdjust: -6,
          yAdjust: -12,
          backgroundColor: '#eef0ff',
          color: '#1F2DCB',
          padding: { x: 6, y: 3 },
          borderRadius: 4,
          font: { size: 11, weight: 600 },
        },
      },
      revealLine: {
        type: 'line',
        yMin: 88,
        yMax: 88,
        borderColor: COL.platform,
        borderDash: [3, 3],
        borderWidth: 1.2,
        label: {
          display: true,
          content: '88 px · Reveal button',
          position: 'end',
          xAdjust: -6,
          yAdjust: 12,
          backgroundColor: '#fff1ed',
          color: '#c23616',
          padding: { x: 6, y: 3 },
          borderRadius: 4,
          font: { size: 11, weight: 600 },
        },
      },
    }
    if (d.cancels.platform != null) {
      const nearLeft = d.cancels.platform < d.xMax * 0.35
      annotations.cssCancel = {
        type: 'line',
        xMin: d.cancels.platform,
        xMax: d.cancels.platform,
        borderColor: COL.cancel,
        borderDash: [4, 4],
        borderWidth: 1.5,
        label: {
          display: true,
          content: `Browser took over (${d.cancels.platform} ms)`,
          position: 'start',
          xAdjust: nearLeft ? 78 : 0,
          yAdjust: 8,
          backgroundColor: '#fef2f2',
          color: '#b42318',
          padding: { x: 6, y: 3 },
          borderRadius: 4,
          font: { size: 11, weight: 600 },
        },
      }
    }
    return {
      type: 'line',
      data: { datasets: makeDatasets(d.series) },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        parsing: false,
        layout: { padding: { top: 4, right: 8 } },
        scales: {
          x: {
            type: 'linear',
            min: 0,
            max: d.xMax,
            title: { display: true, text: 'Time (ms)', font: { size: 11 } },
            ticks: { maxTicksLimit: 5, callback: (v) => `${v} ms` },
            grid: { display: false },
          },
          y: {
            min: 0,
            max: 390,
            title: { display: true, text: 'Pulled left (px)', font: { size: 11 } },
            ticks: { maxTicksLimit: 5, callback: (v) => `${v} px` },
            grid: { color: COL.grid },
          },
        },
        plugins: {
          ...commonPlugins,
          tooltip: makeTooltip(
            (x) => `${Math.round(x)} ms into swipe`,
            (name, _x, y) => `${name}: pulled ${Math.round(y)} px left`
          ),
          annotation: { annotations },
        },
      },
    }
  }

  const d = DATA.morph[plat]
  const annotations: Record<string, AnnotationOptions> = {}
  if (d.cancels.platform != null) {
    const nearLeft = d.cancels.platform < d.xMax * 0.35
    annotations.cssCancel = {
      type: 'line',
      xMin: d.cancels.platform,
      xMax: d.cancels.platform,
      borderColor: COL.cancel,
      borderDash: [4, 4],
      borderWidth: 1.5,
      label: {
        display: true,
        content: `Browser took over (${d.cancels.platform} ms)`,
        position: 'start',
        xAdjust: nearLeft ? 78 : 0,
        yAdjust: 12,
        backgroundColor: '#fef2f2',
        color: '#b42318',
        padding: { x: 6, y: 3 },
        borderRadius: 4,
        font: { size: 11, weight: 600 },
      },
    }
  }
  return {
    type: 'line',
    data: { datasets: makeDatasets(d.series, true) },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      parsing: false,
      layout: { padding: { top: 4, right: 8 } },
      scales: {
        x: {
          type: 'linear',
          min: 0,
          max: d.xMax,
          title: { display: true, text: 'Time (ms)', font: { size: 11 } },
          ticks: { maxTicksLimit: 5, callback: (v) => `${v} ms` },
          grid: { display: false },
        },
        y: {
          reverse: true,
          min: 0,
          max: 400,
          title: { display: true, text: 'Pulled down (px)', font: { size: 11 } },
          ticks: {
            maxTicksLimit: 5,
            callback: (v) => (v === 0 ? 'Top (0 px)' : `${v} px`),
          },
          grid: { color: COL.grid },
        },
      },
      plugins: {
        ...commonPlugins,
        tooltip: makeTooltip(
          (x) => `${Math.round(x)} ms into pull`,
          (name, _x, y) => `${name}: pulled ${Math.round(y)} px down`
        ),
        annotation: { annotations },
      },
    },
  }
}
