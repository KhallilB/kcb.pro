import type { ChartConfiguration, LegendItem } from 'chart.js'

type ItemLike = Pick<LegendItem, 'text'> & Partial<LegendItem>

/** Faint series (e.g. a 36% grey) still get legible legend text. */
export function solidColour(colour: string): string {
  const m =
    /^rgba\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,[^)]*\)$/i.exec(colour)
  return m ? `rgb(${m[1]}, ${m[2]}, ${m[3]})` : colour
}

const CARD = [255, 255, 255] // .study-chart-card white background

function channels(colour: string): number[] | null {
  const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(colour)
  if (hex) return hex.slice(1).map((h) => parseInt(h, 16))
  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(colour)
  return rgb ? rgb.slice(1).map(Number) : null
}

function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastOnCard(colour: string): number {
  const rgb = channels(colour)
  if (!rgb) return 21
  const [hi, lo] = [luminance(CARD), luminance(rgb)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Darkens a series colour just enough for 12 px legend text to pass WCAG AA. */
export function readableText(colour: string): string {
  let rgb = channels(colour)
  if (!rgb) return colour
  let next = colour
  while (contrastOnCard(next) < 4.5) {
    rgb = rgb.map((c) => Math.round(c * 0.92))
    next = `rgb(${rgb.join(', ')})`
  }
  return next
}

export function colourLegendItems<T extends ItemLike>(
  items: T[]
): Array<T & Pick<LegendItem, 'fontColor' | 'lineWidth'>> {
  return items.map((item) => {
    const colour =
      typeof item.strokeStyle === 'string'
        ? readableText(solidColour(item.strokeStyle))
        : undefined
    return { ...item, fontColor: colour ?? item.fontColor, lineWidth: 3 }
  })
}

/** Legend names take their line's colour, so readers match label to series at a glance. */
export function withColouredLegend(
  config: ChartConfiguration,
  defaultLabels: (chart: never) => LegendItem[]
): ChartConfiguration {
  const plugins = config.options?.plugins ?? {}
  const legend = plugins.legend ?? {}
  return {
    ...config,
    options: {
      ...config.options,
      plugins: {
        ...plugins,
        legend: {
          ...legend,
          labels: {
            ...legend.labels,
            generateLabels: (chart) =>
              colourLegendItems(defaultLabels(chart as never)).map((item) => {
                const ds =
                  item.datasetIndex != null
                    ? chart.data.datasets[item.datasetIndex]
                    : undefined
                if (ds && 'showLine' in ds && ds.showLine === false) {
                  return { ...item, pointStyle: 'circle' as const }
                }
                return item
              }),
          },
        },
      },
    },
  } as ChartConfiguration
}
