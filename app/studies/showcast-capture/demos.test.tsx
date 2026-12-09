import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import rawData from './trace-data.json'
import { CadenceCompare, KeyframeSyncCompare } from './demos'
import { cadenceFrameAt, syncDeltaAt } from './sampling'

describe('Showcast capture interactive demos', () => {
  it('samples recorded cadence frame timestamps and flags long pauses', () => {
    const start = cadenceFrameAt(rawData.cadence.tab, 0.02)
    expect(start.x).toBeCloseTo(0.017, 3)
    expect(start.stalled).toBe(false)

    const spike = rawData.cadence.screencast.find((p) => p.y > 50)!
    const sampled = cadenceFrameAt(rawData.cadence.screencast, spike.x + 0.001)
    expect(sampled.x).toBe(spike.x)
    expect(sampled.waitMs).toBeGreaterThan(50)
    expect(sampled.stalled).toBe(true)
  })

  it('computes real keyframe sync shift relative to the opening baseline', () => {
    const rawEarly = syncDeltaAt(rawData.boundary.raw, 10)
    const rawLate = syncDeltaAt(rawData.boundary.raw, 55)
    expect(Math.abs(rawEarly)).toBeLessThan(15)
    expect(Math.abs(rawLate)).toBeLessThan(15)

    const convBefore = syncDeltaAt(rawData.boundary.streamReady, 10)
    const convMid = syncDeltaAt(rawData.boundary.streamReady, 35)
    const convAfter = syncDeltaAt(rawData.boundary.streamReady, 55)
    expect(Math.abs(convBefore)).toBeLessThan(15)
    expect(convMid).toBeLessThan(-600)
    expect(convAfter).toBeLessThan(-1200)
  })

  it('CadenceCompare renders both panes and toggles playback controls', () => {
    render(<CadenceCompare />)
    expect(screen.getByText('Playwright screencast')).toBeInTheDocument()
    expect(screen.getByText('Showcast tab capture')).toBeInTheDocument()

    const speedBtn = screen.getByRole('button', { name: /slow-mo/i })
    fireEvent.click(speedBtn)
    expect(speedBtn).toHaveAttribute('aria-pressed', 'true')
  })

  it('KeyframeSyncCompare jumps across keyframes and updates the shift readout', () => {
    render(<KeyframeSyncCompare />)
    expect(screen.getByText('Raw recording')).toBeInTheDocument()
    expect(screen.getByText('After avconvert')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /After keyframe 1/i }))
    expect(screen.getAllByText(/6[56]\d ms early/i).length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: /After keyframe 2/i }))
    expect(screen.getAllByText(/1\.3 s early/i).length).toBeGreaterThan(0)
  })
})
