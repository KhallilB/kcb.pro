import { vi } from 'vitest'
import { takeUATransition, watchUATransitions } from './ua-transition'

function popstate(animated?: boolean) {
  const event = new PopStateEvent('popstate')
  if (animated !== undefined)
    Object.defineProperty(event, 'hasUAVisualTransition', { value: animated })
  window.dispatchEvent(event)
}

beforeAll(() => watchUATransitions(window))
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  takeUATransition()
  vi.useRealTimers()
})

test('a popstate with a UA transition is taken once', () => {
  popstate(true)
  expect(takeUATransition()).toBe(true)
  expect(takeUATransition()).toBe(false)
})
test('the flag clears on the next task', () => {
  popstate(true)
  vi.runAllTimers()
  expect(takeUATransition()).toBe(false)
})
test('a plain popstate sets nothing', () => {
  popstate()
  popstate(false)
  expect(takeUATransition()).toBe(false)
})
