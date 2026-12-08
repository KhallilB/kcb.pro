# Feel native on a phone

Touch and motion design · December 7, 2026 · revision 2. Covers the whole site and the Waveboard game.

## Why

The site works on a phone, but it feels clunky. Animations run slowly and bounce slightly. A tap shows nothing until the page changes. Nothing follows your finger. On iPhone, swiping back plays Safari's animation and then the site's animation on top of it. The goal is for the site to feel like a well-made native app: it responds the moment a finger lands, moves with the finger, and uses one consistent set of motion rules.

## Goals

- Every tap shows a response within one frame of the finger landing.
- Moving between places can be driven by the finger. You can drag a project or the bio closed and swipe between a project's views. Letting go finishes or cancels the move at the speed of the flick.
- One motion language. Moving between places uses fast springs that never overshoot. Press feedback is quicker still. Desktop uses the same springs.
- The game steers as soon as the finger lands, and a finger can drag the rider across lanes.
- Nothing the browser does on its own gets in the way: no double-tap zoom on controls, no grey tap flash, no hover that stays stuck after a tap, no pull-to-refresh.
- A touch user can see every name a mouse user can see.

## Non-goals

- An installable app, offline support or a standalone display mode.
- Edge-to-edge layout under the notch (`viewport-fit=cover`). It needs the safe-area insets in the core layout maths. That can be its own piece of work.
- The View Transitions API, or rebuilding the stage as scroll containers. Approach 2 below covers why.
- Trackpad, mouse-wheel and mouse-drag gestures on desktop.
- New visual design, colours or content. Desktop should look the same as today.
- Haptics on iOS. Safari has no vibration API.
- The kbui game. It is unbuilt, and its touch rules are recorded below for when it is.

## Anti-goals

The work fails if any of these happen, even if every gesture works:

- Pinch zoom is turned off anywhere except the game's playing field.
- A gesture is the only way to do something. Every gesture keeps a visible button or link that does the same thing (WCAG 2.5.1).
- A gesture steals a scroll. Reading the story or the bio must never close it by accident.
- Dragging drops frames because each finger movement runs through React state or paints more than once a frame.
- Desktop and phone end up with different DOM structures or different springs.

## Constraints

- All motion runs through one loop in `app/site/eclipse/useMotion.ts`, which advances springs from `app/eclipse/spring.ts` and paints with `paint.ts`. `frame.ts` turns spring values into positions. Each spring keeps a position (`x`), a velocity (`v`), a target, and its own `k` and `c`.
- Core modules in `app/eclipse/` do not touch the DOM. The gesture recognizer and the game's lane maths belong there, so they can be unit tested without a browser.
- React Router owns the place. A finished gesture navigates exactly as the matching link would, so Back, Forward, focus and `inert` keep working. Phase changes use `replace`, as `Orbit` already does.
- Reduced motion already snaps every spring. That rule stays.
- No new dependencies.

## Approaches

| Approach                   | What it means                                                                                                                                                                                                                                                                                    | Trade-off                                                                                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **1. One engine (chosen)** | A small, DOM-free gesture module classifies each drag and reports progress and velocity. While you drag, the motion loop sets the springs from your finger. On release it navigates or snaps back and keeps the finger's velocity. The gallery uses the browser's own snapping scroll on phones. | Changes the core motion loop, the riskiest file in the project. It is well covered by tests.                                                                                         |
| 2. Native scroll           | Rebuild project views as scroll-snap pages and let browser physics handle swipes.                                                                                                                                                                                                                | Real native momentum, but it fights a design where the disc, wedges and wipes are drawn by springs. Most of the stage would need rewriting, and desktop and phone would drift apart. |
| 3. Gesture library         | Approach 1, with a library for recognition.                                                                                                                                                                                                                                                      | Saves about 100 lines, adds a dependency, and the motion-loop change is still needed.                                                                                                |

You chose approach 1.

## Motion language

Describe each spring by its **response** (the period of the undamped spring, in seconds) and its **damping ratio** (1 means it never overshoots). Add `tune(response: number, damping: number): readonly [number, number]` to `spring.ts`. It returns `[k, c]` with `k = (2π / response)²` and `c = 2 · damping · √k`. `TUNING` stays the single table.

| Token      | Response  | Damping | Springs                                                                      | Today                                                                                       |
| ---------- | --------- | ------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `navigate` | 0.45 s    | 1.0     | `open`, `about`, `wipe`, `grow`, and every gesture release                   | `open` [70, 13] with a 2% overshoot, `about` [60, 15.5], `wipe` [70, 14], `grow` [60, 15.5] |
| `press`    | 0.2 s     | 1.0     | `peek`, `leanX`, `leanY`, `link` and `moon` while a finger or button is down | `lean` [200, 27], about 0.4 s                                                               |
| `point`    | 0.35 s    | 0.9     | `peek`, `leanX`, `leanY` and `link` for mouse hover and focus                | `lean`                                                                                      |
| `moon`     | unchanged |         | `moon` for hover, focus and ambient pulses                                   | [90, 17]                                                                                    |
| `label`    | unchanged |         | Phase-name fade, on hover and press alike                                    | [120, 20]                                                                                   |
| ambient    | unchanged |         | `fan`, `intro`, `sway`, `wink`, `play`                                       | as today                                                                                    |

`lean` is removed. Springs that serve both hover and press switch their `k` and `c` when their target changes: a press uses `press`, while hover and focus use `point` (or `moon`). `leanX` and `leanY` follow the same input as `peek`, so the disc lean keeps pace with a pressed field.

Ambient motion is deliberate and is not a reaction to input, so it stays as it is. **My call:** the first-visit fan and roll call are not retuned.

The numbers are a starting point. Tune them on a real iPhone, then record the final values here.

Tests:

- `spring.test.ts`: `navigate` peaks at no more than 1.001 and reaches 96% within 0.4 s. `press` reaches 96% within 0.2 s. Replace the `TUNING.lean` hover test with `point`, which settles within 0.4 s.
- `frame.test.ts:117-125` pins `wipe` and `grow`. Update those values to `tune(0.45, 1)`.

## Touch foundations

These apply site-wide and come first.

- Keep the viewport meta as it is. With the default `viewport-fit`, Safari keeps the page clear of the notch in landscape. Add no safe-area padding. On a device, check whether the parked disc or the phone moon row collides with the home bar. If it does, feeding `env(safe-area-inset-bottom)` into `layout()` is follow-up work.
- Set `-webkit-tap-highlight-color: transparent` on the root. Custom press states replace the grey flash.
- Use `touch-action: manipulation` on the root. It stops double-tap zoom and keeps pinch zoom. The only other `touch-action` value on the site is `none` on the game's playing field.
- Use `overscroll-behavior: none` on `html` and `body`, so a downward drag never pulls to refresh.
- Use `user-select: none` and `-webkit-touch-callout: none` on controls, marks, the fields, the moons and the game. The bio, the story, captions and the title stay selectable.
- Put every `:hover` rule behind `@media (hover: hover)`. Two rules are not guarded today: `[data-part='line'] a:hover span` and `[data-part='filmstrip'] button:hover`.
- Set `-webkit-text-size-adjust: 100%`, so text does not grow when the phone turns sideways.
- iOS Safari applies `:active` only when a touch listener exists. Register one passive `touchstart` listener on the document in `main.tsx`.

## Press feedback

Every control responds on finger-down. Actions still run on release.

| Control                                                                                        | Feedback on press                                                                                                                         | Action on release                                                                            |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Home field                                                                                     | `peek` to 1.5 with `press` tuning. It already does this on `pointerdown`.                                                                 | Opens the project, as today.                                                                 |
| Contact link (rim moon)                                                                        | Its name appears through the `link` spring with `press` tuning.                                                                           | Opens the link. Sliding off before release cancels the link and hides the name (WCAG 2.5.2). |
| Phase moon (orbit)                                                                             | The moon lights through `moon` with `press` tuning. Its name fades in through `label`.                                                    | Changes the phase.                                                                           |
| Buttons and links with an icon (back, +, side switch, filmstrip, game controls, demo controls) | `:active` sets `scale: 0.96` and `opacity: 0.85` on the inner `svg` or label, never on the element itself. They return over about 150 ms. | Unchanged.                                                                                   |

Press state for fields and moons comes from `pointerdown`, `pointerup`, `pointercancel` and `pointerleave`. For `pointerType === 'touch'`, `onPointerEnter` does nothing, so touch has exactly one press path and the hover path stays for mice. Contact links never capture the pointer, so the browser's own slide-off cancellation still works.

Paint writes inline `transform` and `opacity` on `[data-part='back']` (`paint.ts:424-431`), and `[data-part='line'] [aria-expanded='true'] span` already rotates. So the press rule uses the separate `scale` property on a child and never `transform` on these elements.

This closes the gap the Eclipse II spec accepted: touch users see link names on press, including with reduced motion, where the name appears without animation.

## Gestures

### Input

Touch gestures use Touch Events, with `touchmove` listeners registered as non-passive. Pointer events stay for press feedback and for the game. **My call:** with Touch Events, the gesture code can call `preventDefault` on single-finger moves it has claimed and leave two-finger pinch zoom alone. That works with `touch-action: manipulation` everywhere, so no surface turns pinch zoom off. It also lets Read and the bio claim a downward drag at the top of their scroll on the first move, before the browser commits to scrolling. Pen and mouse drags start no gestures.

- A touchmove with more than one finger is never prevented, and it cancels any gesture in progress.
- A gesture does not start while the document has a non-empty selection inside the surface.
- Once a gesture passes slop, register a one-shot capture-phase `click` listener on the root that swallows the next click. This stops a cancelled drag from activating a link, a button or the plate (`Eclipse.tsx:177-183`). Remove the listener on the next task if no click arrives.

### The recognizer

`app/eclipse/gesture.ts` is pure and has no DOM:

```ts
type Axis = 'x' | 'y'
interface Sample {
  x: number
  y: number
  t: number
}
interface GestureSpec {
  axis: Axis
  direction: 1 | -1 // sign of movement that counts as progress
  travel: number // px for progress 1
  slop: number // px before deciding; 0 claims on first move
}
type GestureState =
  | { kind: 'undecided' }
  | { kind: 'rejected' } // wrong axis: hand the touch back
  | { kind: 'dragging'; progress: number }
  | { kind: 'released'; commit: boolean; velocity: number } // progress per second
```

- **Slop:** 10 px by default.
- **Axis lock:** the axis whose movement is at least 1.2 times the other's wins. The axis never changes after that. If the winning axis is not the gesture's axis, the state is `rejected` and the surface stops preventing default.
- **Progress:** movement along the axis, times `direction`, divided by `travel`, clamped to `[0, 1]`. There is no rubber-banding. **My call:** `about` and `wipe` are clamped in `frame.ts`, and there is no neighbouring phase to show past the ends, so overshoot would have nothing to draw.
- **Velocity:** a least-squares fit over the last 100 ms of samples, in progress per second.
- **Decision on release:** commit if velocity is greater than 1.5. A flick in the other direction (velocity less than −0.5) cancels, however far the finger went. Otherwise commit if progress is greater than 0.35.

### The motion loop's scrub input

Add a handle returned by `useMotion`:

```ts
interface Scrub {
  begin(kind: 'close' | 'bio' | 'phase', toPhase?: number): void
  move(progress: number): void
  end(commit: boolean, velocity: number): void
}
```

- `move` stores the progress and asks for a frame. It never calls `tick()` directly. Several moves within one frame paint once.
- While a scrub is active, the scrubbed spring's `x` is set from progress each tick and its target is ignored.
- `end` pins the scrubbed spring's target to its final value at once: the committed value, or the starting value on cancel. It also sets `v` from the release velocity, scaled to the spring's direction. The pin holds until `current.current` (the route's targets) agrees with it. This covers the frames between release and React committing the route change.

`frame.ts` clamps `m.open[i]` before it moves the disc (`frame.ts:57-61`), as it already does for every other use of `open`. That way an upward drag or a fast flick can't push the disc past its rest positions.

### Drag down to close a project

- **Listener:** on `[data-part='root']` while a project is open, so the field's coloured margin around the stage also counts.
- **Excluded starts:** the Waveboard game while it is open, playground iframes (they swallow touches anyway), kbui demo controls marked `data-own-touch`, `video` within 56 px of the bottom of its `getBoundingClientRect()`, the gallery strip, and `[data-part='filmstrip']`.
- **Spec:** axis `y`, direction `1`, travel 45% of `innerHeight`, slop 10.
- **While dragging:** `open[active]` follows `1 − progress`. The wedge shrinks back, the disc returns and the stage fades with the finger.
- **On commit:** `navigate(home)`, exactly like the back button. Focus returns to the field, as today.
- **On cancel:** `open` springs back to 1.
- **Inside Read:** if the story's `scrollTop` is above 0, the touch belongs to the scroll. If `scrollTop` is 0, the first `touchmove` decides at once (slop 0). Downward, with `dy ≥ |dx|`, claims the gesture and calls `preventDefault`. Anything else is rejected, and the scroll proceeds.

### Drag down to close the bio

- **Listener:** on the disc while the bio is open. Excluded: `[data-part='rim']` and its contact links, and the bio toggle link.
- **Spec:** axis `y`, direction `1`, travel 35% of `innerHeight`. While the bio has scrolled, the Read rule applies: no gesture unless it is at the top, and then the first move decides.
- **While dragging:** `about` follows `1 − progress`.
- **On commit:** navigate to home, as the bio toggle does.

### Swipe sideways between views

- **Surface:** the same listener and exclusions as drag-to-close, when the open project has two or more phases. Each touch is recognized once: the first axis lock chooses close (`y`) or phase (`x`).
- **Spec:** axis `x`. A leftward swipe (direction `−1`) goes to the next phase in `field.phases` order, and a rightward swipe (direction `1`) to the previous one. Travel is 60% of the stage width. At the first or last phase, the swipe that has no neighbour is rejected, and nothing moves.
- **While dragging:** this needs changes to `aimPhases` and `visibleLayers`:
  - `begin('phase', neighbour)` sets `display.previous = display.current`, `display.current = neighbour`, `wipe[active].x = 0`. It marks the display as scrubbing, so `aimPhases` does not reset `reveal` when it sees `display.current !== next`.
  - `move` sets `wipe[active].x = progress`. The neighbour's layer is revealed by the existing circular wipe from its moon. The neighbour's moon lights once progress passes 0.5.
  - **On commit:** `end(true, v)` pins `wipe` to 1 with the release velocity, then calls `navigate(phasePath(field, neighbour), { replace: true })`. When the route arrives, `aimPhases` sees `display.current === next` and leaves the spring alone.
  - **On cancel:** `end(false, v)` pins `wipe` to 0. When it settles (`x ≤ 0.001`), swap back: `display.current = display.previous`, `wipe.x = 1`, `v = 0`. `visibleLayers` treats `progress ≤ 0.001` as settled on `previous`, just as it treats `progress ≥ 0.999` as settled on `current` today.
- **Playground:** `Playground` (`Stage.tsx:22-40`) mounts its iframe once the project is open, not once its phase is active. That way a swipe toward Try reveals a loaded frame. The iframe keeps `loading="lazy"`.

### Gallery

**My call:** phone widths get the scroll-snap strip, and desktop keeps today's layout. The review suggested accepting a stacked caption bar on desktop. Instead I'd keep the same DOM and use a different layout above 720 px of container width, so desktop doesn't change at all.

- The DOM stays as today: each `<figure>` keeps its `<figcaption>`. The figures sit in a new `[data-part='strip']` wrapper.
- Below 720 px of container width, and only under `html[data-js]`, the strip is `display: flex; overflow-x: auto; scroll-snap-type: x mandatory; overscroll-behavior-x: contain; touch-action: manipulation`. Each figure is `flex: 0 0 100%` with `scroll-snap-align: center`. Every figure is shown, and `data-current` marks the snapped one.
- At 720 px and up, the strip is `display: contents`, and the existing `display: contents` rule on the current figure keeps working. Desktop looks and behaves exactly as today.
- Without JavaScript, the vertical stack is unchanged, so `smoke.spec.ts:489-493` keeps passing.
- `current` changes at once on an arrow or thumbnail press. That press then scrolls the strip to the figure with `scrollTo({ behavior: 'smooth' })`, or `'instant'` when wrapping from last to first or from first to last. A swipe updates `current` on `scrollend`, or on the snapped figure's `IntersectionObserver` crossing 0.6 where `scrollend` is missing. jsdom tests drive `current` through the buttons, as they do today.
- The stage window resizes to the new shot's proportions instantly when `current` changes, as `theaterLayout` does today. It is not animated.

### Browser back and forward gestures

iOS Safari and Android Chrome animate their own back gesture. The site then replays its closing animation, which looks like a double transition.

- `ua-transition.ts` registers a `popstate` listener (`watchUATransitions`) before the router mounts. When `event.hasUAVisualTransition === true`, it records the destination path and the time. Feature-detect the property. Where it is missing, behave as today.
- Registering before the router mounts guarantees the listener runs first. The review said `capture: true` would not help here. Current DOM rules fire capture listeners first at the target [likely], but early registration makes that moot.
- The flag is matched to its path and lasts 500 ms. Consumers read it with `isUATransition(path)`. Reading does not clear it, because the router commits in a transition and every consumer must see it. The motion loop snaps a change whose path matches, and the side-switch coin flip (`Eclipse.tsx`) skips its animation the same way.
- A `popstate` that changes nothing cannot snap a later tap: the path no longer matches, and the window expires. A router commit later than 500 ms after the back gesture brings back the double transition.
- Browser support is [likely]: MDN documents the property and WebKit enabled it in 2024, but the first Safari version that shipped it is unclear.

### Reduced motion

Gestures still work. Under reduced motion they are recognized but not tracked: nothing follows the finger. On release, the same commit rule applies and the change snaps. **My call:** following the finger is direct manipulation and could be allowed, but closing a project moves the disc across the whole screen.

## The Waveboard game

- **Lane maths:** add `laneAt(y: number): Lane` to `app/eclipse/wave-runner.ts`. Its input is a y in the sea's viewBox units. The bands match the hit rectangles in `WaveSea.tsx`: lane `l` covers `waveLanes[l].baseline − 66` up to `baseline + 46`. A y above the first band (under the HUD) gives lane 0, and a y below the last band gives lane 2. The component converts client coordinates with `getScreenCTM()`. That step is covered by e2e only, because jsdom lacks it.
- **Steer on finger-down:** `pointerdown` on the sea calls `choose(laneAt(y))` and sets a `handledByPointer` ref. The lane rect's `onClick` ignores the click while that ref is set, then clears it. Keyboard Enter and Space, and clicks that don't follow a `pointerdown` (such as a VoiceOver double-tap), still steer.
- **Drag across lanes:** with the pointer captured, a `pointermove` into another band steers to that lane. This is off while `reduced || paused`, where each step advances a gate and a drag would skip several. There, only the tap steers. **My call:** sliding is direct manipulation and needs no new rule to teach. The group's `aria-label` mentions dragging.
- **Field hardening:** `touch-action: none` on `.crest-game` (the one place pinch zoom is off, which is acceptable because the game is optional and every action has a button), plus `user-select: none` and `-webkit-touch-callout: none`.
- **Closing:** gestures are off while the game is open. The back control and Escape are the ways out.
- **Haptics:** where `navigator.vibrate` exists, call `navigator.vibrate(15)` once on a reef hit while the page is visible. Ring catches get no vibration.
- **Press feedback** on back, pause, resume and replay follows the button rule.

## kbui game (when built)

Build press-and-hold touch-first. Capture the pointer on press. Release places the thumb. `pointercancel`, or a scroll that starts before release, cancels without scoring. Use `touch-action: none` on the switch mark only.

## Accessibility

- Every gesture has a button or link equivalent: the back button, the bio toggle, the moons, the gallery arrows and thumbnails, the lane buttons.
- Actions run on release, except game steering, where acting on finger-down is essential to the game (a WCAG 2.5.2 exception).
- Screen-reader gestures do not create touch sequences the recognizer claims. Confirm with VoiceOver on a device.
- Focus after a gesture matches focus after the equivalent link.

## Testing

**Unit (Vitest)**

- `gesture.ts`: slop, axis lock and rejection, slop 0 claiming on the first move, clamping, the velocity fit, commit by distance, commit by flick, a backward flick cancels.
- `spring.ts` and `frame.ts`: the values above. `frame` clamps `open` for the disc position.
- `wave-runner.ts`: `laneAt` at every band edge, above the first band and below the last.

**Component (Testing Library, jsdom)**

- A contact link pressed with `pointerType: 'touch'` shows its name. A touch `pointerenter` alone shows nothing.
- Scrub: `begin('close')`, then `move(0.5)`, then `end(true, 2)`. The `open` spring pins to 0 before the route changes, and the stage reaches home.
- Phase scrub: cancelling restores the current phase with `wipe` at 1. Committing reaches the neighbour with no reset of `wipe`.
- Game: a `pointerdown` steers once, and the following click does not steer again. A click with no `pointerdown` steers.
- The `popstate` flag snaps a change to its own path within 500 ms and nothing else.

**End to end (Playwright)**

- Add a `mobile` project in step 1: Chromium, a 390 × 844 viewport, `hasTouch` and `isMobile`, running tests tagged `@touch`.
- Add a swipe helper that sends `Input.dispatchTouchEvent` through a CDP session, with timed moves so velocity is realistic.
- Cases:
  - A slow drag past 35% closes the project and focuses its field. A short drag springs back. A short fast flick closes.
  - In Read scrolled down, a downward drag scrolls. At the top, it closes.
  - A sideways swipe changes the phase, and `history.length` is unchanged. A swipe from the last phase toward a missing neighbour does nothing.
  - On a phone, a gallery swipe changes the shot and the counter. At 1280 px, the gallery looks as it does today.
  - In the game, finger-down steers and a drag crosses two lanes.
  - After tapping a filmstrip button, it has no hover style.
  - A drag that starts on a link and is cancelled does not follow the link.
- Keep the existing desktop suite unchanged and passing.

**On a real device**
These cannot be automated:

- iPhone Safari:
  - Edge-swipe back shows one transition.
  - Double-tap on controls doesn't zoom.
  - Pinch zoom works on the stage, in Read and on the gallery.
  - Nothing collides with the home bar.
  - An edge-swipe Back from a project view other than the first does not start a phase wipe under Safari's own animation.
  - Sideways landscape works.
  - VoiceOver can use everything.
- Android Chrome: the predictive back gesture, and vibration on a reef hit.
- Frame rate while dragging, on a mid-range Android phone.

Record what was and wasn't checked.

## Build order

Each step can ship on its own:

1. Touch foundations, the iOS `:active` listener, and the Playwright `mobile` project with its swipe helper.
2. Motion tokens (`tune`, the retune and the per-input `k`/`c` switch) and press feedback.
3. Snap on browser back gestures.
4. The gesture module, Touch Events wiring, the click suppressor, the scrub API and the `frame.ts` clamp, with drag to close a project and the bio.
5. Swipe between views (the scrub changes to `aimPhases` and `visibleLayers`, and the playground mounting early).
6. The gallery strip on phones.
7. Game steering, field hardening and the haptic.

## Left to the builder

- Internal names inside `useMotion` beyond the `Scrub` interface.
- Whether the gallery's `IntersectionObserver` fallback is needed at all, once you've checked `scrollend` support on the target devices.
- Fine-tuning token values on a device, recorded in the table above.
- Updating `docs/architecture.md` to cover `gesture.ts`, the scrub input and the `popstate` flag.

## Revision 2

An external review of revision 1 found six blockers and several gaps. All were checked against the code and folded in above. Two parts of the review's reasoning were corrected:

- Touch browsers do fire `pointerleave` after `pointerup`, which the Pointer Events spec requires for pointers that can't hover. The conclusion still stands: touch now ignores `pointerenter` and uses an explicit press path.
- Capture listeners at the target now run first. Registering before the router mounts is used anyway.

One recommendation was replaced: the review suggested accepting a stacked caption bar on desktop. Instead, the strip applies only below 720 px, so desktop is unchanged.

Touch input moved to Touch Events, so no surface needs a `pinch-zoom` keyword or a `touch-action: none` fallback.

## Revision 3

Device testing on an iPhone 16 found that drag-to-close and sideways swipes work. It asked for three more things: open a field by sliding the eclipse, a calmer wave game with touch-aware onboarding, and proof that gestures work and stay smooth in every browser engine.

### Slide the eclipse to open a field

- **Where:** on the home stage, with no field open and the bio closed. The listener is the same `[data-part='root']` and the same recognizer, scrub input and commit rules as drag-to-close.
- **Which field:** each field's open animation moves the disc along a direction (from its slot in `geometry.ts`). A drag opens the field whose disc travel best matches the drag: dragging the disc down uncovers the field above it, and dragging it up uncovers the field below. On the phone layout that is Waveboard above and the second field below. On wider layouts with more fields, each field is a one-way surface on the axis of its travel, and the recognizer's axis lock picks it.
- **While dragging:** `open[field]` follows `progress`, so the field's whole open animation plays at the finger's pace. That includes the disc moving, the wedge growing and the stage fading in. Movement across the locked axis moves the disc too, at 0.2 of the finger with rubber-band resistance, so the disc feels free to slide but the field choice stays put.
- **Reversing:** dragging back toward the start closes the field with the finger, even one grabbed mid-flight. Past rest, without a lift, the same touch hands over to the opposite field on that axis, offset by how far the finger already is past rest. The disc never stops at rest while the finger keeps moving.
- **Closing the way it opened:** on an open field, outside Read, the open slide in reverse also closes it, with the disc following the finger: on the phone, dragging up closes Waveboard. It is skipped where that drag already has a job: kbui's reverse is the existing drag down, and a sideways reverse belongs to phase swipes. Drag-to-close is one-way, so an upward drag it cannot use stays free.
- **Travel:** the disc's own travel distance for that field's open animation. Commit and cancel use the same rules as close: past half the travel, or a flick above 1.5 travel per second; a backward flick below −0.5 cancels.
- **On commit:** `navigate(fieldPath)`, exactly like tapping the field. Its tabs and phases then open as they do after a tap.
- **On cancel:** `open[field]` springs back to 0, and the disc returns to centre with the finger's velocity.
- **Excluded starts:** the contact links on the disc's rim, the bio toggle, and anything `ownsTouch` already excludes. A tap on a field still opens it. A tap on the disc still does what it does today.
- **Reduced motion:** the drag is recognised but not tracked. On release the same commit rule applies, and the field opens without animation.
- **Mouse and pen:** still start nothing. Desktop mouse drag stays a non-goal.

### Wave game

- **Lane highlight:** while a finger or mouse button is down on the sea, the lane under it is highlighted with a soft fill on its band. A quick tap flashes the band for 150 ms. The highlight follows drag steering. It is decorative only and doesn't change the screen-reader output.
- **Calmer drag:**
  - Drag steering starts only after the pointer moves 16 CSS px from where it landed, so a tap with a little wobble stays one tap.
  - After that, a lane change needs the pointer to be 20 viewBox units inside the new band (hysteresis), so jitter on a boundary can't flip lanes back and forth.
  - One steer per band crossing. The first press still steers at once.
- **Touch-aware onboarding:** on a touch device, the two opening cues light the top wave and then the bottom wave, each with a tap mark, instead of the up and down arrow buttons. A device counts as touch when `matchMedia('(pointer: coarse)')` matches. It switches to touch, for the rest of the visit, as soon as a `pointerdown` with `pointerType: 'touch'` reaches the game. Keyboard and mouse users keep the arrow cues. The group's `aria-label` keeps naming both ways to steer.
- **No focus boxes on tap:** a pointer press on a lane must not leave the dashed focus outline. `pointerdown` on the sea calls `preventDefault()` for mouse and touch, so the press steers without moving focus. Keyboard focus keeps its `:focus-visible` outline. **My call:** removing focus outlines altogether would leave keyboard players unable to see where they are. Only pointer presses lose the box.

### Cross-browser proof

- **Engines:** the `@touch` suite runs in three Playwright projects:
  - `mobile`: Chromium, real touch input over CDP.
  - `mobile-webkit`: WebKit with the iPhone 15 descriptor.
  - `mobile-firefox`: Firefox with `hasTouch`.
- **Touch input outside Chromium:** WebKit and Firefox have no CDP touch input. There, the `swipe` helper dispatches `TouchEvent`s with real `Touch` objects at the element under the finger, on the same schedule. This proves the gesture code in each engine. It doesn't prove the browser's own scroll arbitration, which only a device shows.
- **Desktop engines:** the desktop suite also runs on WebKit and Firefox, to prove mouse input starts nothing and the desktop layout is unchanged.
- **Smoothness check:** a `trace` helper records, on every animation frame during a drag and for 600 ms after release, the finger position and the disc's rendered centre. Assertions:
  - the disc moves the same way as the finger, with no reversal while the finger moves one way;
  - no frame-to-frame jump of the disc exceeds the finger's own step plus 4 px;
  - the first frame after release continues from the last dragged frame, within 4 px;
  - the disc settles within 1 s.
  
  This runs for close, open, and a phase swipe in all three mobile engines. Frame timings are logged, not asserted, because headless frame pacing is noisy.
- **Real devices:** once Xcode is installed, the iOS Simulator runs the device checklist in Safari. The checklist gains: slide the eclipse up and down on the home screen; the wave game's lane highlight and tap cues; no focus box after tapping a lane.
