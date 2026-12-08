# Native Touch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Eclipse feel like a native app on a phone. Presses respond on finger-down, springs are faster and don't bounce, the finger can drive closing a project or the bio and switching views, the gallery snaps, and the Waveboard game steers on touch.

**Architecture:**

- A pure recognizer in `app/eclipse/gesture.ts` turns touch samples into progress, velocity and a commit decision.
- A `Scrub` handle returned by `useMotion` lets the finger set one spring directly. On release it pins the spring's target, so the route change continues the motion without a jump.
- Touch Events drive gestures. Pointer events drive press feedback and the game.

**Tech Stack:** React 19, React Router 7, TypeScript, Vitest + Testing Library (jsdom), Playwright (Chromium), Bun.

**Spec:** `docs/superpowers/specs/2026-12-07-native-touch-design.md` (revision 2). Read it before each task. Where this plan says "per spec", the spec's values are binding.

## Global Constraints

- No new dependencies.
- `app/eclipse/` modules never touch the DOM.
- Pinch zoom is never disabled except on `.crest-game` (`touch-action: none`). The site's only other `touch-action` value is `manipulation`.
- Touch gestures start only from Touch Events with one finger. Mouse and pen drags start nothing. Gestures never run while the Waveboard game is open.
- Every gesture keeps its existing button or link equivalent. Actions run on release, except game steering.
- Desktop at 1280 × 800 must look and behave as today, apart from the new spring timings. The existing desktop e2e suite stays green.
- Reduced motion snaps. Gestures are recognized but not tracked.
- Finger moves never set React state. Paint happens at most once per animation frame.
- Commits are SSH-signed (`git commit -S`) with no AI attribution or `Co-authored-by` trailer.
- Comments: one line inline, three lines at most for a doc comment, and only for intent, an invariant or a constraint.

## Review Focus

Five cases the spec implies but no feature test would hit by accident. Each is pinned by a test in the task named.

1. A two-finger pinch that starts on an open stage zooms and never closes the project. **Task 7:** `a second finger cancels the drag and is never prevented`.
2. A plain tap on a link inside the stage still follows the link. The click suppressor only arms past slop. **Task 7:** `a tap with no movement still clicks`.
3. A new drag that starts while a release is still pinned is ignored, so it cannot fight the spring. **Task 7:** `begin during a pin is a no-op`.
4. Rotating the phone or resizing mid-drag cancels and springs back. **Task 7:** `resize mid-drag cancels`.
5. Hiding the tab mid-drag cancels. **Task 7:** `visibilitychange mid-drag cancels`.

---

### Task 1: Touch foundations and the mobile test project

**Files:**

- Modify: `app/styles/eclipse.css` (root rules near line 35, hover rules at about lines 153 and 378)
- Modify: `app/site/eclipse/wave-game.css` (`.crest-game`)
- Modify: `app/main.tsx`
- Modify: `playwright.config.ts`
- Create: `tests/e2e/touch.ts` (the swipe helper)
- Create: `tests/e2e/touch.spec.ts`

**Interfaces:**

- Produces: `swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, ms?: number): Promise<void>`. It sends a touchStart, 12 evenly timed touchMoves and a touchEnd through `page.context().newCDPSession(page)` and `Input.dispatchTouchEvent`. The default `ms` is 250.
- Produces: the Playwright projects `desktop` (`grepInvert: /@touch/`) and `mobile` (Chromium, viewport 390 × 844, `hasTouch: true`, `isMobile: true`, `grep: /@touch/`).

- [ ] **Step 1: Write the failing e2e tests** in `tests/e2e/touch.spec.ts`, tagged `@touch`:
  - `foundations: no tap flash, manipulation on root, overscroll none @touch`. Assert that `getComputedStyle(root).webkitTapHighlightColor` is `rgba(0, 0, 0, 0)`, that root `touchAction` is `manipulation`, that `html` and `body` have `overscrollBehaviorY` `none`, and that `.crest-game` has `touchAction` `none` once it's open.
  - `a tapped filmstrip button keeps no hover style @touch`. On `/work/kbui/look`, tap "Next shot" and assert its computed `backgroundColor` equals that of an untapped thumbnail.
  - `swipe helper delivers a touch sequence @touch`. Add a `touchmove` counter via `page.evaluate`, `swipe` from (200, 400) to (200, 600), and assert the count is 12.
- [ ] **Step 2: Run them to see them fail**

  Run: `bunx playwright test --config=playwright.config.ts --project=mobile`

  Expected: the config has no `mobile` project yet, so this errors.

- [ ] **Step 3: Implement the foundations per spec.**
  - Add the two Playwright projects and `tests/e2e/touch.ts`.
  - Add the root CSS: tap highlight, `touch-action: manipulation`, `-webkit-text-size-adjust: 100%`, and `overscroll-behavior: none` on `html` and `body`.
  - Add `user-select: none` and `-webkit-touch-callout: none` on `[data-field]`, `[data-link]`, `[data-moon]`, `button`, `[data-part='back']` and `.crest-game`.
  - Wrap the two unguarded `:hover` rules in `@media (hover: hover)`.
  - Add `touch-action: none` to `.crest-game`.
  - In `main.tsx`, add `document.addEventListener('touchstart', () => {}, { passive: true })` before hydrating.
- [ ] **Step 4: Run both projects**

  Run: `bunx playwright test --config=playwright.config.ts`

  Expected: every `mobile` test passes, and the `desktop` suite passes unchanged.

- [ ] **Step 5: Commit**

  ```bash
  git add app/styles/eclipse.css app/site/eclipse/wave-game.css app/main.tsx playwright.config.ts tests/e2e/touch.ts tests/e2e/touch.spec.ts
  git commit -S -m "Stop the browser's own touch behaviour from getting in the way"
  ```

### Task 2: Motion tokens

**Files:**

- Modify: `app/eclipse/spring.ts`
- Modify: `app/eclipse/spring.test.ts`
- Modify: `app/eclipse/frame.test.ts:117-125`
- Modify: `app/site/eclipse/useMotion.ts:79-95` (the spring construction)

**Interfaces:**

- Produces: `tune(response: number, damping: number): readonly [number, number]`.
- Produces: `TUNING` with the keys `navigate`, `press`, `point`, `moon`, `label`, `play`, `fan`, `intro`, `wink` and `sway`. The keys `open`, `about`, `wipe`, `grow` and `lean` are removed. Values follow the spec: `navigate = tune(0.45, 1)`, `press = tune(0.2, 1)` and `point = tune(0.35, 0.9)`. Every other value is unchanged.

- [ ] **Step 1: Write the failing tests** in `spring.test.ts`, reusing the file's `run()` helper:
  - `tune(0.45, 1)` is close to `[(2*Math.PI/0.45)**2, 2*Math.sqrt((2*Math.PI/0.45)**2)]` to 6 digits.
  - `navigate never overshoots and reaches 96% within 0.4 s`. Assert `peak <= 1.001`, and that the time when |x − 1| was last at least 0.04 is under 0.4.
  - `press reaches 96% within 0.2 s`.
  - Replace the `TUNING.lean` test with `hover answers in under 0.4 s` on `TUNING.point`, keeping the existing `settled < 0.4` assertion.
  - Change `TUNING.open` and `TUNING.about` in the first and third tests to `TUNING.navigate`.
  - In `frame.test.ts`, the profile test expects `{ wipe: … }` and `{ grow: … }` to be replaced by `navigate: tune(0.45, 1)`, with `moon`, `label` and `play` unchanged.
- [ ] **Step 2: Run them to see them fail**

  Run: `bunx vitest run --config vitest.config.ts app/eclipse/spring.test.ts app/eclipse/frame.test.ts`

  Expected: FAIL. `tune` is not exported.

- [ ] **Step 3: Implement `tune` and the new `TUNING`.** In `useMotion.ts`:
  - Build `open`, `about`, `wipe` and `grow` with `TUNING.navigate`.
  - Build `leanX`, `leanY`, `peek` and `link` with `TUNING.point`.
- [ ] **Step 4: Run the whole unit suite**

  Run: `bun run test`

  Expected: PASS. If `Eclipse.test.tsx` timing tests now settle sooner, they should still pass, because they use `settle(4000)`.

- [ ] **Step 5: Commit**

  ```bash
  git add app/eclipse/spring.ts app/eclipse/spring.test.ts app/eclipse/frame.test.ts app/site/eclipse/useMotion.ts
  git commit -S -m "Move between places on faster springs that never overshoot"
  ```

### Task 3: Press feedback

**Files:**

- Modify: `app/site/eclipse/useMotion.ts` (`Targets`, and the tuning switch in `tick`)
- Modify: `app/site/eclipse/Eclipse.tsx` (press state)
- Modify: `app/site/eclipse/Fields.tsx`, `Moons.tsx`, `Orbit.tsx`, `Disc.tsx`
- Modify: `app/styles/eclipse.css`, `app/site/eclipse/wave-game.css` (the `:active` rules)
- Test: `app/site/eclipse/Fields.test.tsx`, `Orbit.test.tsx`, `Eclipse.test.tsx`

**Interfaces:**

- Consumes: `TUNING.press`, `TUNING.point` and `TUNING.moon` from Task 2.
- Produces: `Targets.pressing: boolean`. It is true while a pointer is down on a field, a contact link or a phase moon. In `tick`, assign `k` and `c` on every pass:
  - `peek`, `leanX`, `leanY` and `link` take `t.pressing ? TUNING.press : TUNING.point`.
  - `moon` takes `t.pressing ? TUNING.press : TUNING.moon`.
- Produces: `Moons` prop `onPress(index: number | null): void`, and `Orbit` prop `onPress(index: number | null): void`. Both are called with the index on `pointerdown`, and with `null` on `pointerup`, `pointercancel` and `pointerleave`.
- `Fields`' `onPeek` keeps its signature. For `pointerType === 'touch'`, `onPointerEnter` is a no-op on fields, contact links and phase moons.

- [ ] **Step 1: Write the failing tests**
  - In `Fields.test.tsx`: `a touch pointerenter alone does not peek`. `fireEvent.pointerEnter(kbui, { pointerType: 'touch' })`, then expect `onPeek` not to have been called. Then send `pointerDown` with `pointerType: 'touch'` and expect `['kbui', 1.5]`.
  - In `Eclipse.test.tsx`: `pressing a contact link with touch names it; lifting clears`. Render `/`, settle, and send `pointerDown` with `{ pointerType: 'touch' }` on the `Email` link. `lit(container)` should equal `['Email']`. After `pointerUp` and `pointerLeave` it should equal `[]`. Use the `LINKS` names the existing test uses.
  - In `Orbit.test.tsx`: `a touch press lights the moon and release clears it`. `onPress` is called with `[0]` and then `[null]`.
- [ ] **Step 2: Run them to see them fail**

  Run: `bunx vitest run --config vitest.config.ts app/site/eclipse/Fields.test.tsx app/site/eclipse/Orbit.test.tsx app/site/eclipse/Eclipse.test.tsx`

  Expected: FAIL.

- [ ] **Step 3: Implement.**
  - In `Eclipse.tsx`, keep `pressed: 'field' | 'link' | 'moon' | null`. `pressing` is `pressed !== null || point.amount > 1`.
  - A link press calls `light(i)` and sets `pressed`. A moon press calls `pointAtMoon(i)` and sets `pressed`. Release clears both, unless focus holds them.
  - Add the CSS `:active` rules per spec, using `scale: 0.96; opacity: 0.85` on the child `svg`, or on the label `span` for text links. Never put `transform` on `[data-part='back']` or the line toggle.
- [ ] **Step 4: Run the unit suite and the e2e suite**

  Run: `bun run test && bunx playwright test --config=playwright.config.ts`

  Expected: PASS.

- [ ] **Step 5: Commit** the files above with the message `Answer every press the moment a finger lands`.

### Task 4: Snap after a browser back gesture

**Files:**

- Create: `app/site/eclipse/ua-transition.ts`
- Modify: `app/main.tsx`, `app/site/eclipse/useMotion.ts`, `app/site/eclipse/Eclipse.tsx:60-80`
- Test: `app/site/eclipse/ua-transition.test.ts`, `app/site/eclipse/Eclipse.test.tsx`

**Interfaces:**

- Produces: in `ua-transition.ts`:
  - `watchUATransitions(target: Window): void` adds the `popstate` listener. It sets the flag when `'hasUAVisualTransition' in event && event.hasUAVisualTransition`, and schedules `setTimeout(clear, 0)`.
  - `takeUATransition(): boolean` returns the flag and clears it.
- `main.tsx` calls `watchUATransitions(window)` before hydrating. `useMotion`'s `tick` calls `takeUATransition()` only when the route targets changed since the last tick, and ORs the result into `snap`. The coin flip in `Eclipse.tsx` calls `swap()` at once when `takeUATransition()` is true.

- [ ] **Step 1: Write the failing tests**
  - In `ua-transition.test.ts`:
    - `a popstate with a UA transition is taken once`. Dispatch a `PopStateEvent` with `hasUAVisualTransition` set through `Object.defineProperty`. `takeUATransition()` returns `true`, then `false`.
    - `the flag clears on the next task`. With fake timers, dispatch, run `vi.runAllTimers()`, and expect `false`.
    - `a plain popstate sets nothing`.
  - In `Eclipse.test.tsx`: `a back gesture the browser animated closes without animating`. Open `/work/kbui`, settle, then set the flag through `watchUATransitions` and a synthetic event. Navigate back. After one 16 ms tick, the `[data-stage]` of kbui has `--o` equal to `0`.
- [ ] **Step 2: Run them to see them fail.** Expected: FAIL, because the module doesn't exist.
- [ ] **Step 3: Implement** per the interfaces.
- [ ] **Step 4: Run** `bun run test`. Expected: PASS.
- [ ] **Step 5: Commit** with the message `Skip the closing animation when the browser already played its back gesture`.

### Task 5: Gesture recognizer

**Files:**

- Create: `app/eclipse/gesture.ts`, `app/eclipse/gesture.test.ts`

**Interfaces:**

- Produces: the types `Axis`, `Sample`, `GestureSpec` and `GestureState`, exactly as in the spec.
- Produces: `startGesture(spec: GestureSpec, first: Sample): Gesture`, where `Gesture` has `move(s: Sample): GestureState` and `release(t: number): GestureState`. The defaults are `slop = 10`, a lock ratio of 1.2, a 100 ms velocity window, a commit velocity of 0.5 and a commit distance of 0.35.

- [ ] **Step 1: Write the failing tests.** Each builds samples 8 ms apart:
  - `stays undecided inside slop`: a move of (6, 6) gives `undecided`.
  - `locks to its axis`: on a `y` spec, (3, 20) gives `dragging`.
  - `rejects the other axis and stays rejected`: (20, 3), then (0, 80), stays `rejected`.
  - `slop 0 claims on the first move`: (0, 1) gives `dragging`.
  - `progress is clamped`: on travel 100, a 150 px move gives `progress` 1, and a −30 px move gives 0.
  - `commits past 0.35 when slow`: 40 px over 400 ms gives `released`, `commit: true`.
  - `cancels under 0.35 when slow`: 30 px over 400 ms gives `commit: false`.
  - `a flick commits early`: 20 px in the last 40 ms on travel 100 gives velocity > 0.5 and `commit: true`.
  - `a backward flick cancels however far`: 80 px forward, then −20 px in the last 40 ms gives `commit: false`.
  - `velocity is a least-squares fit over the last 100 ms`: samples at a constant 1 px/ms on travel 100 give velocity close to 10, to 2 digits.
- [ ] **Step 2: Run them to see them fail**

  Run: `bunx vitest run --config vitest.config.ts app/eclipse/gesture.test.ts`

  Expected: FAIL.

- [ ] **Step 3: Implement** `app/eclipse/gesture.ts` per the spec's Recognizer section.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** with the message `Recognise drags along one axis with progress, velocity and a commit decision`.

### Task 6: The scrub handle and the disc clamp

**Files:**

- Create: `app/eclipse/scrub.ts`, `app/eclipse/scrub.test.ts`
- Modify: `app/site/eclipse/useMotion.ts`, `app/eclipse/frame.ts:57-61`
- Test: `app/eclipse/frame.test.ts`. The handle's behaviour in the live loop is tested through touch in Task 7.

**Interfaces:**

- Produces: the pure pin rules in `app/eclipse/scrub.ts`. `useMotion` uses these, and nothing else changes spring state during a scrub.
  - `follow(s: Spring, value: number): void` sets `x = target = value` and `v = 0`.
  - `release(s: Spring, value: number, velocity: number, snap: boolean): void` sets `target = value` and `v = velocity`. With `snap`, it sets `x = value` and `v = 0` instead.
  - `pinHolds(pinned: number, routeTarget: number): boolean` returns `pinned !== routeTarget`.
- Produces: `useMotion(...)` returns a `Scrub`: `begin(kind: 'close' | 'bio' | 'phase', toPhase?: number): void`, `move(progress: number): void`, `end(commit: boolean, velocity: number): void`, and `active(): boolean`.
  - `close` drives `open[targets.open]` as `1 − progress`.
  - `bio` drives `about` as `1 − progress`.
  - `phase` is wired in Task 8. Here it only throws `not yet`.
- On `end`, the spring's target is pinned (to 0 on commit, or back to 1 on cancel), and `v = −velocity` for `close` and `bio`. The pin holds while `current.current` disagrees, and clears once it agrees.
- Under reduced motion, `move` changes nothing. `end` sets `x` to the pinned value at once.
- `move` asks for a frame with `requestAnimationFrame` if none is pending. It never calls `tick()` directly.
- `begin` while any pin holds does nothing.
- Shell access: `Eclipse.tsx` keeps the handle in a ref and passes it to Task 7's hook.

- [ ] **Step 1: Write the failing tests**
  - In `frame.test.ts`: `the disc never passes its rest positions`. Calling `frame` with `m.open[i] = 1.4` gives the same `discX` and `discY` as `1`. With `−0.3`, it gives the same as `0`.
  - In `scrub.test.ts`:
    - `follow pins position and stops motion`.
    - `release keeps the finger's velocity`: `release(s, 0, -3, false)` gives `v === -3` and `target === 0`, and one `advance` moves `x` down.
    - `release under snap lands at once`.
    - `a pin holds until the route agrees`.
- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement** the clamp in `frame.ts` (use the clamped `open[i]` in place of `m.open[i]`), `scrub.ts`, and the handle in `useMotion`.
- [ ] **Step 4: Run** `bun run test`. Expected: PASS.
- [ ] **Step 5: Commit** with the message `Let a finger drive a spring and hand it back without a jump`.

### Task 7: Drag down to close a project and the bio

**Files:**

- Create: `app/site/eclipse/useTouchGesture.ts`
- Modify: `app/site/eclipse/Eclipse.tsx`, `app/site/eclipse/Disc.tsx`, `app/site/eclipse/demos/KbuiDemo.tsx` (add `data-own-touch` on its controls)
- Test: create `app/site/eclipse/useTouchGesture.test.tsx`, and add to `tests/e2e/touch.spec.ts`

**Interfaces:**

- Consumes: `startGesture` (Task 5), `Scrub` (Task 6).
- Produces: `useTouchGesture(root: RefObject<HTMLElement | null>, options: { enabled: boolean; surfaces(target: Element): Array<{ spec: GestureSpec; begin(): void; commit(): void; scroller?: HTMLElement }>; scrub: Scrub; reduced: boolean }): void`.
  - It attaches non-passive `touchstart`, `touchmove`, `touchend` and `touchcancel` listeners on `root`.
  - It picks candidate surfaces at `touchstart`. The first one whose spec reaches `dragging` wins, and it calls `preventDefault` on that one-finger move.
  - Once the touch passes slop, it arms a one-shot capture `click` swallower on `root`, cleared with `setTimeout(0)` after `touchend`.
  - Any of these cancels with `scrub.end(false, 0)`: a second finger, `resize`, `visibilitychange` to hidden, or a non-empty selection inside `root` at start.
- `Eclipse.tsx` supplies the surfaces:
  - **close:** used when a project is open and the game is not. The spec is `{ axis: 'y', direction: 1, travel: innerHeight * 0.45, slop: 10 }`. `commit` is `navigate(home)`.
  - **bio:** used when the bio is open. Travel is `innerHeight * 0.35`, and `commit` is `navigate(home)`.
  - Excluded targets: `.crest-game`, `iframe`, `[data-own-touch]`, `[data-part='strip']`, `[data-part='filmstrip']`, a `video` touched within 56 px of its rect bottom, and, for the bio, `[data-part='rim']` and the bio toggle link.
  - When the touch starts inside `[data-phase='read']` or the bio's scroller with `scrollTop > 0`, there is no surface. At `scrollTop === 0`, use `slop: 0`.

- [ ] **Step 1: Write the failing tests.** In `useTouchGesture.test.tsx`, dispatch `TouchEvent`s with a `touches` array of `{ clientX, clientY, identifier }` on a rendered `/work/kbui` with fake timers:
  - `dragging down 60% closes the project`. Expect `location.pathname === '/'` and the kbui field focused.
  - `a short slow drag springs back`. The path is unchanged.
  - `a second finger cancels the drag and is never prevented` (Review Focus 1). The two-finger `touchmove` has `defaultPrevented === false`, and the path is unchanged.
  - `a tap with no movement still clicks` (Review Focus 2). A touchstart and touchend at the same point, then `click` on the "Back to home" link, navigates.
  - `a cancelled drag does not click`. Drag 20 px, return, release, then `click` on a link inside the stage. It doesn't navigate.
  - `resize mid-drag cancels` (Review Focus 4), and `visibilitychange mid-drag cancels` (Review Focus 5).
  - `Read scrolled down keeps its scroll`. With `scrollTop = 40`, a downward drag is not prevented.
  - `Read at the top claims the first downward move`. With `scrollTop = 0`, the first `touchmove` has `defaultPrevented === true`.
  - `the stage follows the finger`. After a 50% drag and a 16 ms tick, the kbui `[data-stage]` `--o` is between 0.4 and 0.6.
  - `begin during a pin is a no-op` (Review Focus 3). Commit a flick, then start a new drag within 16 ms. `--o` keeps falling and the path reaches `/`.
  - `reduced motion: nothing follows, release snaps`. With `stubReducedMotion(true)`, `--o` stays `1` mid-drag, and a commit gives `0` on the next tick.
  - `dragging the bio down closes it`, from `/about`.
  - `the open game blocks gestures`.

  In `touch.spec.ts`, using `swipe`:
  - `drag down closes a project @touch`. On `/work/kbui`, swipe from (195, 300) to (195, 700) over 500 ms. The URL becomes `/`.
  - `a fast short flick closes @touch`. Swipe 120 px over 80 ms.
  - `a cancelled drag on a link does not follow it @touch`.

- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement** the hook and the surfaces.
- [ ] **Step 4: Run** `bun run test && bunx playwright test --config=playwright.config.ts`. Expected: PASS.
- [ ] **Step 5: Commit** with the message `Drag a project or the bio down to close it`.

### Task 8: Swipe between views

**Files:**

- Modify: `app/site/eclipse/useMotion.ts` (`aimPhases`, the `phase` scrub), `app/site/eclipse/paint.ts:227-240` (`visibleLayers`), `app/site/eclipse/Stage.tsx:22-40` (`Playground`), `app/site/eclipse/Eclipse.tsx` (the phase surface)
- Test: `app/site/eclipse/paint.test.ts`, `app/site/eclipse/useTouchGesture.test.tsx`, `tests/e2e/touch.spec.ts`

**Interfaces:**

- Consumes: `Scrub` (Task 6), `useTouchGesture` (Task 7).
- Produces: `scrub.begin('phase', neighbour)`. Its behaviour follows the spec's "While dragging" list, including the `scrubbing` mark on `display`, the cancel swap-back at `x ≤ 0.001`, and the commit with no reset.
- Produces: `visibleLayers` treats `progress <= 0.001` as settled on `previous`.
- Produces: the phase surfaces added in `Eclipse.tsx` when `active.phases.length > 1`, both with travel `stageWidth * 0.6`:
  - `{ axis: 'x', direction: -1 }` to the next phase, if one exists.
  - `{ axis: 'x', direction: 1 }` to the previous phase, if one exists.
  - `commit` is `navigate(phasePath(active, neighbour), { replace: true })`.
- `Playground` mounts when the project is open. Its `visited` state is set from `open`, not from `active`.

- [ ] **Step 1: Write the failing tests**
  - In `paint.test.ts`: `a wipe at 0 shows only the previous layer`.
  - In `useTouchGesture.test.tsx` (the phase scrub, driven by touch):
    - `the neighbour's moon lights past halfway`. At 0.4 its `[data-moon]` has no `data-on`. At 0.6 it does.
    - `phase scrub reveals the neighbour and commit keeps its motion`. On `/work/waveboard`, `begin('phase', 1)`, `move(0.6)`, `end(true, 1)`, then navigate to Look. The `wipe` (read through the layer `clip-path` radius) keeps growing across the route change and never returns to a smaller radius.
    - `phase scrub cancel restores the current view`. After settling, only the Watch layer is visible and has no clip.
  - In `useTouchGesture.test.tsx`:
    - `a left swipe moves to the next view and replaces history`.
    - `a swipe with no neighbour does nothing`.
    - `swipes over the filmstrip belong to it`.
    - `the playground iframe exists once the project opens`. This is for kbui `try`, if the catalog has a playground. Otherwise use the fixture from `withProjectFields`.
  - In `touch.spec.ts`: `a sideways swipe changes the view without a new history entry @touch`.
- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `bun run test && bunx playwright test --config=playwright.config.ts`. Expected: PASS.
- [ ] **Step 5: Commit** with the message `Swipe sideways between a project's views`.

### Task 9: The gallery strip on phones

**Files:**

- Modify: `app/site/eclipse/phases/Look.tsx`, `app/styles/eclipse.css` (the Look rules, about lines 330-425)
- Test: `app/site/eclipse/phases/phases.test.tsx`, `tests/e2e/touch.spec.ts`, `tests/e2e/smoke.spec.ts` (unchanged, and must still pass)

**Interfaces:**

- Produces: `<div data-part="strip">` wrapping the figures.
  - Below 720 px of container width, under `html[data-js]`, it scroll-snaps per the spec. At 720 px and up, it is `display: contents`.
  - Arrows and thumbnails set `current` at once, then call `scrollTo`: `'smooth'`, or `'instant'` on a wrap.
  - A swipe sets `current` from `scrollend`, or from the `IntersectionObserver` fallback at 0.6.

- [ ] **Step 1: Write the failing tests**
  - In `phases.test.tsx`: `figures sit in one strip and keep their captions`. There is one `[data-part='strip']` with every `figure` inside it, and each `figure` contains its `figcaption`. The existing arrow and thumbnail test keeps passing unchanged.
  - In `touch.spec.ts`:
    - `a gallery swipe changes the shot and counter @touch`. On `/work/kbui/look`, swipe left across the shot. The counter reads `2 / 3`.
    - `wrapping jumps without scrolling past every shot @touch`.
  - In `smoke.spec.ts`, no change. The 1280 px gallery tests and the no-JS stack test must still pass.
- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `bun run test && bunx playwright test --config=playwright.config.ts`. Expected: PASS.
- [ ] **Step 5: Commit** with the message `Swipe through screenshots on a phone`.

### Task 10: Game steering on touch

**Files:**

- Modify: `app/eclipse/wave-runner.ts`, `app/site/eclipse/WaveSea.tsx`, `app/site/eclipse/WaveGame.tsx`
- Test: `app/eclipse/wave-runner.test.ts`, `app/site/eclipse/WaveGame.test.tsx`, `tests/e2e/wave-game.spec.ts`

**Interfaces:**

- Produces: `laneAt(y: number): Lane`. Lane `l` covers `[waveLanes[l].baseline − 66, waveLanes[l].baseline + 46)`. Below the first band it returns 0, and above the last band it returns 2.
- Produces: the `WaveSea` prop `onLane(lane: Lane)` is unchanged. Add the prop `dragSteer: boolean`, which the game passes as `!reduced && !paused`.
  - `pointerdown` on the sea's `<svg>` converts coordinates with `getScreenCTM().inverse()`, calls `onLane(laneAt(y))` and captures the pointer.
  - `pointermove` steers when the lane changes and `dragSteer` is true.
  - A `handledByPointer` ref makes the next `click` on a lane rect a no-op.
- `WaveGame` calls `navigator.vibrate?.(15)` once when `run.status` becomes `'hit'` and `!document.hidden`. Update the group's `aria-label` to "…Tap or drag across the waves, or use the up and down arrows."

- [ ] **Step 1: Write the failing tests**
  - In `wave-runner.test.ts`: `laneAt maps band edges and clamps outside`. `laneAt(11)` and `laneAt(12)` are 0, `laneAt(123.9)` is 0, `laneAt(124)` is 1, `laneAt(236)` is 2, and `laneAt(400)` is 2.
  - In `WaveGame.test.tsx`, stubbing `SVGSVGElement.prototype.getScreenCTM` to return an identity-like matrix:
    - `a pointer press steers once and its click is ignored`.
    - `a click with no press still steers`.
    - `dragging crosses lanes while running and not while paused`.
    - `a reef hit vibrates once`, with a stubbed `navigator.vibrate`.
  - In `wave-game.spec.ts`: `finger-down steers and a drag crosses two lanes @touch`.
- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `bun run test && bunx playwright test --config=playwright.config.ts`. Expected: PASS.
- [ ] **Step 5: Commit** with the message `Steer the wave game the moment a finger lands, and by dragging`.

### Task 11: Docs and the full gate

**Files:**

- Modify: `docs/architecture.md` (the "Motion and interaction" table)
- Modify: the spec's Motion language table, if device tuning changed any values

- [ ] **Step 1: Add three rows** to the architecture table:
  - `app/eclipse/gesture.ts`: recognizing drags.
  - `app/site/eclipse/useTouchGesture.ts`: touch wiring and gesture surfaces.
  - `app/site/eclipse/ua-transition.ts`: snapping after browser back gestures.
- [ ] **Step 2: Run the repository gate**

  Run: `bun run check`

  Expected: lint, build, unit, integration and e2e (`desktop` and `mobile`) all pass.

- [ ] **Step 3: Record the device checklist.** List each item from the spec's "On a real device" in the PR description, marked checked or not checked.
- [ ] **Step 4: Commit** with the message `Document the touch layer`.
