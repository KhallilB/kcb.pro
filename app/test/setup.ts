import '@testing-library/jest-dom/vitest'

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
