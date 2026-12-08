# 005 · Give one scheduler control of scene motion

## Decision

Let React set the destination and remember which fields have opened, while one scheduler owns the active side’s frames, timers and cleanup.

## Status

Accepted. Recorded 8 December 2026 from the implementation on main at `a4f749f`.

## Context

A side change restarts the animation. A field’s first-open tab sequence should still play only once while the scene is mounted.

## Options considered

- Chosen — keep first-open memory in the React hook.
- Rejected — let the scheduler own that memory, which would clear it on each side change.

## Consequences

The hook and scheduler have different lifetimes. The scheduler must release its callbacks and observers when the side changes or the scene unmounts.

## What this misses

Matching layout and focus does not measure animation speed.

## Threat model

Cleanup prevents an old callback from painting a scene the visitor has already left.

## Non-goals

Changing the animation design or claiming a speed improvement.

## Revisit when

Multiple scenes need to animate independently, or profiling shows that scheduling delays frames.

## Adoption

The hook owns first-open memory. The scheduler calls separate measurement and painting functions and snaps to the destination for reduced motion.

## Validation

The scene tests exercise navigation and reduced motion. The motion change also compared layout and focus across viewport sizes.

## Links

[Touch gesture decision](009-drive-touch-with-scene-springs.md) · [Motion guide](../architecture.md#motion-and-interaction) · [React hook](../../app/site/eclipse/useMotion.ts) · [Scheduler](../../app/site/eclipse/sceneMotion.ts) · [PR #180](https://github.com/KhallilB/kcb.pro/pull/180)
