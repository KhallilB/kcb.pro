import '@testing-library/jest-dom/vitest'

// Media playback is exercised in the browser suite.
HTMLMediaElement.prototype.play = async () => {}
HTMLMediaElement.prototype.pause = () => {}

// jsdom has no layout; scrolling is a no-op here.
window.scrollTo = () => {}
Element.prototype.scrollIntoView ??= () => {}
