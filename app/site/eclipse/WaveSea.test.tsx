import { createRef } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { startRun } from '@app/eclipse/wave-runner'
import { WaveSea } from './WaveSea'

const proto = SVGSVGElement.prototype as unknown as Record<string, unknown>
const ctm = () => ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) })

afterEach(() => vi.restoreAllMocks())

function sea(distance: number) {
  return (
    <WaveSea
      run={{ ...startRun(), distance }}
      water={createRef()}
      reducedMotion={false}
      settle={0}
      active
      dragSteer
      onLane={() => {}}
    />
  )
}

const count = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.filter(([type]) => String(type).startsWith('pointer')).length

test('window listeners register once however often the sea re-renders', () => {
  const add = vi.spyOn(window, 'addEventListener')
  const remove = vi.spyOn(window, 'removeEventListener')
  const { rerender, unmount } = render(sea(0))
  const added = count(add)
  for (let i = 1; i <= 5; i++) rerender(sea(i))
  expect(count(add)).toBe(added)
  expect(count(remove)).toBe(0)
  unmount()
  expect(count(remove)).toBe(added)
})

test('a window pointerup still clears the pressed lane after re-renders', () => {
  vi.useFakeTimers()
  try {
    proto.getScreenCTM = ctm
    const { rerender, container } = render(sea(0))
    const held = () => container.querySelector('[data-held]')
    fireEvent(
      screen.getByRole('group', { name: 'Choose a wave' }),
      Object.assign(
        new Event('pointerdown', { bubbles: true, cancelable: true }),
        {
          clientX: 100,
          clientY: 20,
          pointerId: 1,
          button: 0,
          isPrimary: true,
          pointerType: 'touch',
        }
      )
    )
    rerender(sea(1))
    expect(held()).not.toBeNull()
    fireEvent(window, Object.assign(new Event('pointerup'), { pointerId: 1 }))
    act(() => vi.advanceTimersByTime(200))
    expect(held()).toBeNull()
  } finally {
    vi.useRealTimers()
  }
})
