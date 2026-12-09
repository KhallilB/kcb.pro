import type { ChartConfiguration, LegendItem } from 'chart.js'

type ItemLike = Pick<LegendItem, 'text'> & Partial<LegendItem>

/** Faint series (e.g. a 36% grey) still get legible legend text. */
export function solidColour(colour: string): string {
  const m =
    /^rgba\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,[^)]*\)$/i.exec(colour)
  return m ? `rgb(${m[1]}, ${m[2]}, ${m[3]})` : colour
}

export function colourLegendItems<T extends ItemLike>(
  items: T[]
): Array<T & Pick<LegendItem, 'fontColor' | 'lineWidth'>> {
  return items.map((item) => {
    const colour =
      typeof item.strokeStyle === 'string'
        ? solidColour(item.strokeStyle)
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
              colourLegendItems(defaultLabels(chart as never)),
          },
        },
      },
    },
  } as ChartConfiguration
}
