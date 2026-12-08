# 009 · Let touch gestures drive the scene’s existing springs

## Decision

Let a one-finger drag move the same springs used by buttons and links, then navigate through the router when the visitor releases a committed gesture.

## Status

Accepted. Recorded 8 December 2026 from PR #177.

## Context

A visitor can slide a project open, drag it closed or swipe between views. All three actions need to respect ordinary scrolling, keyboard focus and browser history.

## Options considered

- Chosen — hand movement and release velocity to the scene scheduler. Touch and keyboard navigation reach the same destination.
- Rejected — rebuild the stage around scrolling panels. That would require a second way to position the disc and fields.
- Rejected — add a gesture library. The scheduler would still have to handle release and cancellation.

## Consequences

The scheduler must hand control between the finger and the springs without a jump. With reduced motion, the route change takes effect on release without tracking the finger visually.

## What this misses

Browser automation exercises gesture behavior. It cannot establish how responsive a drag feels on every phone.

## Threat model

A drag can take over while someone is reading. The recognizer checks the scroll position and direction before it claims the touch. A second finger cancels the gesture.

## Non-goals

Desktop mouse dragging. Each gesture also has a button or link.

## Revisit when

The scene layout changes enough that native scrolling can handle both the movement and navigation.

## Adoption

The touch hook recognizes input. The scheduler applies the drag and release, and the router still owns the destination.

## Validation

The touch suite covers opening a field, closing a project, leaving a scrollable view open and springing back after a short slide.

## Links

[Scene motion ownership](005-use-one-motion-scheduler.md) · [Architecture guide](../architecture.md#motion-and-interaction) · [Touch hook](../../app/site/eclipse/useTouchGesture.ts) · [Browser tests](../../tests/e2e/touch.spec.ts) · [PR #177](https://github.com/KhallilB/kcb.pro/pull/177)
