import { vi } from 'vitest'
import { isUATransition, watchUATransitions } from './ua-transition'

function popstate(animated?: boolean) {
  const event = new PopStateEvent('popstate')
  if (animated !== undefined)
    Object.defineProperty(event, 'hasUAVisualTransition', { value: animated })
  window.dispatchEvent(event)
}

beforeAll(() => watchUATransitions(window))
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  popstate()
  vi.useRealTimers()
})

test('a popstate with a UA transition holds for its own path, read by every consumer', () => {
  popstate(true)
  expect(isUATransition(window.location.pathname)).toBe(true)
  expect(isUATransition(window.location.pathname)).toBe(true)
})
test('another path is not a UA transition', () => {
  popstate(true)
  expect(isUATransition('/elsewhere')).toBe(false)
})
test('the flag lapses after 500 ms', () => {
  popstate(true)
  vi.advanceTimersByTime(499)
  expect(isUATransition(window.location.pathname)).toBe(true)
  vi.advanceTimersByTime(1)
  expect(isUATransition(window.location.pathname)).toBe(false)
})
test('a plain popstate clears it', () => {
  popstate(true)
  popstate()
  expect(isUATransition(window.location.pathname)).toBe(false)
  popstate(true)
  popstate(false)
  expect(isUATransition(window.location.pathname)).toBe(false)
})
