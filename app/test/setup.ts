import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'

// Fake-timer files can run synchronously past Vitest's 60 s worker RPC timeout;
// a real macrotask after each test lets the worker read its replies.
const realSetTimeout = globalThis.setTimeout
afterEach(() => new Promise<void>((resolve) => realSetTimeout(resolve, 0)))

// Media playback is exercised in the browser suite.
HTMLMediaElement.prototype.play = async () => {}
HTMLMediaElement.prototype.pause = () => {}

// jsdom has no layout; scrolling is a no-op here.
window.scrollTo = () => {}
Element.prototype.scrollIntoView ??= () => {}

// jsdom lacks PointerEvent; tests need pointerType to reach handlers.
if (!('PointerEvent' in window)) {
  class PointerEventShim extends MouseEvent {
    pointerType: string
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init)
      this.pointerType = init.pointerType ?? ''
    }
  }
  Object.defineProperty(window, 'PointerEvent', {
    value: PointerEventShim,
    configurable: true,
    writable: true,
  })
}
