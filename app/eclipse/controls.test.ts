import { describe, expect, it } from 'vitest'
import { armed, inReach, PRESS_SLOP } from './controls'

describe('armed', () => {
  it('arms only once the pull reaches the threshold', () => {
    expect(armed(false, 119, 120, 16)).toBe(false)
    expect(armed(false, 120, 120, 16)).toBe(true)
  })

  it('stays armed inside the slack so a wobble cannot flicker it', () => {
    expect(armed(true, 110, 120, 16)).toBe(true)
  })

  it('disarms once the pull falls back past the slack', () => {
    expect(armed(true, 104, 120, 16)).toBe(false)
  })
})

describe('inReach', () => {
  const rect = { left: 100, top: 100, right: 200, bottom: 140 }

  it('counts the button itself and a margin around it', () => {
    expect(inReach(rect, { x: 150, y: 120 })).toBe(true)
    expect(inReach(rect, { x: 200 + PRESS_SLOP, y: 120 })).toBe(true)
    expect(inReach(rect, { x: 150, y: 100 - PRESS_SLOP })).toBe(true)
  })

  it('a finger past the margin has slid off', () => {
    expect(inReach(rect, { x: 201 + PRESS_SLOP, y: 120 })).toBe(false)
    expect(inReach(rect, { x: 150, y: 141 + PRESS_SLOP })).toBe(false)
  })

  it('takes a custom margin', () => {
    expect(inReach(rect, { x: 205, y: 120 }, 0)).toBe(false)
  })
})
