const WINDOW_MS = 500
let seen: { path: string; at: number } | null = null

// Records the destination of a popstate the browser already animated.
export function watchUATransitions(target: Window): void {
  target.addEventListener('popstate', (event) => {
    seen =
      'hasUAVisualTransition' in event && event.hasUAVisualTransition
        ? { path: target.location.pathname, at: performance.now() }
        : null
  })
}

// Read-only: the router commits in a transition, so every consumer must see it.
export function isUATransition(path: string): boolean {
  return !!seen && seen.path === path && performance.now() - seen.at < WINDOW_MS
}
