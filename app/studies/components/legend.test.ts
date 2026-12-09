import { describe, expect, it } from 'vitest'
import {
  colourLegendItems,
  contrastOnCard,
  readableText,
  solidColour,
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

  it('darkens a light series colour until its label passes AA on the card', () => {
    expect(contrastOnCard('#F24E2A')).toBeLessThan(4.5)
    expect(contrastOnCard(readableText('#F24E2A'))).toBeGreaterThanOrEqual(4.5)
    expect(readableText('#1F2DCB')).toBe('#1F2DCB')
  })
})
