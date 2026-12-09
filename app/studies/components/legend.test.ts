import { describe, expect, it } from 'vitest'
import type { ChartConfiguration, LegendItem } from 'chart.js'
import {
  colourLegendItems,
  contrastOnCard,
  readableText,
  solidColour,
  withColouredLegend,
} from './legend'

describe('series-coloured chart legends', () => {
  it('drops transparency so a faint series still has readable legend text', () => {
    expect(solidColour('rgba(17, 17, 20, 0.36)')).toBe('rgb(17, 17, 20)')
    expect(solidColour('#F24E2A')).toBe('#F24E2A')
  })

  it('paints each legend label and swatch in its series colour', () => {
    const items = colourLegendItems([
      { text: 'Pure CSS', strokeStyle: '#F24E2A', lineWidth: 1 },
      {
        text: 'Default HTML',
        strokeStyle: 'rgba(17, 17, 20, 0.36)',
        lineWidth: 1,
      },
    ])
    expect(items.map((i) => [i.text, i.fontColor, i.lineWidth])).toEqual([
      ['Pure CSS', readableText('#F24E2A'), 3],
      ['Default HTML', 'rgb(17, 17, 20)', 3],
    ])
  })

  it('darkens a light series colour just enough to pass AA on the white chart card', () => {
    expect(contrastOnCard('#FFFFFF')).toBeCloseTo(1, 2)
    expect(contrastOnCard('#F24E2A')).toBeLessThan(4.5)
    expect(contrastOnCard(readableText('#F24E2A'))).toBeGreaterThanOrEqual(4.5)
    expect(readableText('#1F2DCB')).toBe('#1F2DCB')
  })

  it('uses a circle swatch for dot-only datasets (showLine: false)', () => {
    const config: ChartConfiguration = {
      type: 'line',
      data: {
        datasets: [
          { label: 'Each flash', data: [], showLine: false },
          { label: 'Best fit', data: [] },
        ],
      },
    }
    const wrapped = withColouredLegend(
      config,
      () =>
        [
          {
            text: 'Each flash',
            datasetIndex: 0,
            strokeStyle: '#1F2DCB',
            pointStyle: 'line',
            lineWidth: 1,
          },
          {
            text: 'Best fit',
            datasetIndex: 1,
            strokeStyle: '#111114',
            pointStyle: 'line',
            lineWidth: 1,
          },
        ] as LegendItem[]
    )
    const fakeChart = { data: config.data }
    const generate = wrapped.options?.plugins?.legend?.labels?.generateLabels
    const items = generate?.(fakeChart as never) ?? []
    expect(items[0]?.pointStyle).toBe('circle')
    expect(items[1]?.pointStyle).toBe('line')
  })
})
