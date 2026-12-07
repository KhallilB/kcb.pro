let pending = false

// Records popstates the browser already animated; clears after the task.
export function watchUATransitions(target: Window): void {
  target.addEventListener('popstate', (event) => {
    if ('hasUAVisualTransition' in event && event.hasUAVisualTransition) {
      pending = true
      setTimeout(() => {
        pending = false
      }, 0)
    }
  })
}

export function takeUATransition(): boolean {
  const was = pending
  pending = false
  return was
}
