# Native Touch Revision 3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Slide the eclipse to open a field, calm the wave game's touch steering and teach it by touch, and prove every gesture in Chromium, WebKit and Firefox.

**Architecture:**

- The cross-browser projects, the touch fallback and the smoothness trace land first, so every later e2e test runs in all engines from the start.
- Opening reuses the built gesture system: a pure `openDrags(layout)` says which way each field's disc travels, the home stage gets one-way surfaces from it, and a new `'open'` scrub kind drives `open[field]` forward, the mirror of `'close'`.
- The wave game gains a pure `steerLane` (hysteresis) beside `laneAt`. `WaveSea` owns the drag start, the lane highlight and the focus-free press. `WaveGame` owns the touch-aware cues.

**Tech Stack:** React 19, React Router 7, TypeScript, Vitest + Testing Library (jsdom), Playwright 1.58 (Chromium, WebKit, Firefox), Bun.

**Spec:** `docs/superpowers/specs/2026-12-07-native-touch-design.md`, section "Revision 3". The earlier sections describe the built system this plan reuses. Where this plan says "per spec", the spec's values are binding. Rulings on the spec's ambiguities are marked **Ruling** and are binding too.

## Global Constraints

- No new dependencies.
- `app/eclipse/` modules never touch the DOM.
- Pinch zoom is never disabled except on `.crest-game` (`touch-action: none`). The site's only other `touch-action` value is `manipulation`.
- Touch gestures start only from one-finger Touch Events. Mouse and pen drags start nothing. Desktop mouse drag stays a non-goal. Gestures never run while the Waveboard game is open.
- Every gesture keeps its button or link equivalent. A tap on a field still opens it. A tap on the disc does what it does today.
- Actions run on release, except game steering.
- Commit rules are the recognizer's, unchanged: commit if velocity > 1.5 travel/s; a backward flick below −0.5 cancels; otherwise commit if progress > 0.35. **Ruling:** the spec's "past half the travel" conflicts with "the same rules as close", which is 0.35 in `app/eclipse/gesture.ts`. Use 0.35.
- Every gesture release continues on the `navigate` spring (`tune(0.45, 1)`), at the finger's velocity.
- React Router owns the place. A committed open calls `navigate(field.href)`, exactly like tapping the field.
- Reduced motion: gestures are recognized but not tracked. On release the change snaps.
- Finger moves never set React state. Paint happens at most once per animation frame. The wave highlight may set state on press, on a lane change and on release, never per move.
- Desktop at 1280 × 800 looks and behaves as today. The desktop suite stays green in all three engines.
- Tests are never weakened: no looser thresholds, no deleted assertions. An engine-specific failure is a test-helper fix or a product bug, handled Red then Green (Task 1, Step 4). An engine-scoped `test.skip` is allowed only when it is conditioned on a measured engine limit, carries a one-line reason, and is recorded in the ledger (R35, R40, R42); it is never a way past a product bug.
- Commits are SSH-signed (`git commit -S`), with no AI attribution and no `Co-authored-by` trailer.
- Comments: one line inline, three lines at most for a doc comment, and only for intent, an invariant or a constraint.
- Work continues on `khallil/touch-native-feel` (PR 177).

## Review Focus

Five cases the spec implies but no feature test would hit by accident. Each is pinned by a test in the task named.

1. A drag that starts on a field's wedge opens the field its direction picks, and the touched field's link does not fire on lift. **Task 3:** `a drag that starts on a field opens by direction, not by the field touched`.
2. A second finger or a rotation mid open-drag cancels, and the disc and its drift return home. **Task 3:** `a second finger or a resize cancels an open drag`.
3. While a finger holds an open drag still, idle winks and the pressed field's peek do not animate the home stage under it. **Task 3:** `a held open drag keeps the other field still`.
4. On a tablet or wide touch screen, the drag axis is horizontal. **Task 3:** `on a wide screen, dragging right opens the first field`.
5. After a mouse press on a lane, focus stays on the game group, so the arrow keys still steer. **Task 4:** `after a mouse press the arrow keys still steer`.

---

### Task 1: Every engine, a touch fallback and the smoothness trace

**Files:**

- Modify: `playwright.config.ts`
- Modify: `tests/e2e/touch.ts` (helpers), `tests/e2e/touch.spec.ts`
- Modify: `tests/e2e/wave-game.spec.ts:272-299` (move the raw CDP calls onto `finger`)
- Modify: `tests/e2e/smoke.spec.ts:149-165` (`isMobile` in Firefox)
- Modify: `.github/workflows/ci.yml` (the "Install Playwright browser" step), `docs/deploying.md:60`
- Product fixes only if Step 4 finds them, for example `app/site/eclipse/WaveSea.tsx` with `app/site/eclipse/WaveGame.test.tsx`

**Interfaces:**

- Produces: six Playwright projects. `desktop` and `mobile` are unchanged.
  - `desktop-webkit`: `{ browserName: 'webkit' }`, `grepInvert: /@touch/`.
  - `desktop-firefox`: `{ browserName: 'firefox' }`, `grepInvert: /@touch/`.
  - `mobile-webkit`: `{ ...devices['iPhone 15'] }` (393 × 659 viewport, `isMobile`, `hasTouch`, WebKit), `grep: /@touch/`.
  - `mobile-firefox`: `{ browserName: 'firefox', viewport: { width: 390, height: 844 }, hasTouch: true }`, `grep: /@touch/`. No `isMobile`: Playwright throws `options.isMobile is not supported in Firefox`.
- Produces, in `tests/e2e/touch.ts`:
  - `type Point = { x: number; y: number }`.
  - `at(page: Page, fx: number, fy: number): Point`: a point at fractions of `page.viewportSize()`. Every touch coordinate in the e2e suite uses it, because the iPhone 15 viewport is 659 px tall and today's hand-written points reach y = 700.
  - `native(page: Page): boolean`: true in Chromium.
  - `finger(page: Page, start: Point): Promise<{ move(p: Point): Promise<void>; up(opts?: { click?: boolean }): Promise<void> }>`.
    - Chromium: `Input.dispatchTouchEvent` over CDP, as `swipe` does today.
    - Elsewhere: resolve `document.elementFromPoint(start)` once and keep it on `window`. Every later event goes to that same target, as real touch input does. Before each touch event, dispatch the pointer event a browser sends first (`pointerdown`, `pointermove`, `pointerup`, with `pointerType: 'touch'`, `pointerId: 1`, `isPrimary: true`, `button: 0`). Then dispatch the touch event: `new TouchEvent(type, { touches, targetTouches, changedTouches, bubbles: true, cancelable: true, composed: true })`, built from `new Touch({ identifier: 0, target, clientX, clientY, pageX, pageY })`. `touchend` has empty `touches` and the last point in `changedTouches`.
    - `up({ click: true })` in the fallback dispatches `click` on the target in the same `evaluate` as `touchend`, as a browser does after a short touch. In Chromium the option does nothing, because the browser decides.
  - `swipe(page, from, to, ms = 250, opts?: { click?: boolean })`: built on `finger`. 12 moves, `ms / 12` apart, then `up(opts)`.
  - `trace(page: Page, gesture: () => Promise<void>, follow: 'disc' | 'wipe'): Promise<TraceSample[]>`, with `TraceSample = { t: number; finger: Point | null; disc: Point; wipe: number | null }`.
    - Document capture listeners on `touchstart`, `touchmove` and `touchend` keep the latest finger point, or `null` after the lift.
    - Each frame runs `requestAnimationFrame(() => setTimeout(sample, 0))`, so the sample reads what the motion loop has just painted.
    - `disc` is the centre of `[data-part='disc']`'s `getBoundingClientRect()`. Rotation is about the centre, so the centre is exact.
    - `wipe` is the incoming layer's reveal, read from its `clip-path: circle(R px at ox px oy px)` against the layer box `w × h`: `(R − r0) / (r1 − r0)`, with `r0 = hypot(ox − clamp(ox, 0, w), oy − clamp(oy, 0, h))` and `r1 = hypot(max(|ox|, |w − ox|), max(|oy|, |h − oy|))`. It is `null` before any clip appears, and `1` once the clip has gone again.
    - Sampling stops 1000 ms after the lift. Frame intervals (p50, p95 and max) are attached with `test.info().attach('frames', …)`. They are logged, not asserted.
  - `checkTrace(samples: TraceSample[], g: { axis: 'x' | 'y'; direction: 1 | -1; travel: number; follow: 'disc' | 'wipe' }): void` throws on the first failure. It works in progress units, so one rule fits close, open and a phase swipe:
    - Finger progress `fp = clamp((finger[axis] − first[axis]) · direction / travel, 0, 1)`.
    - Follower progress `p`: for `wipe`, the sample's `wipe`. For `disc`, `(disc − disc₀) · (discEnd − disc₀) / |discEnd − disc₀|²`, where `discEnd` is the last sample. The trace is only for commits.
    - Let `px = 1 / travel`. The four assertions per spec:
      1. **Same way:** on drag frames where `fp` did not fall, `p` does not fall by more than `0.5 · px`.
      2. **No jump:** on drag frames, `|Δp| ≤ max(|Δfp|, |Δfp_prev|) + 4 · px`. The previous step is allowed because a touch can land between the paint and the sample.
      3. **Continues on release:** the first frame after the lift moves on from the last dragged frame by no more than that frame's own step plus `4 · px`, and never backward by more than `0.5 · px`.
      4. **Settles:** the last frame where `|Δp| > 0.5 · px` is within 1000 ms of the lift.
  - **Ruling:** the spec states the bounds in disc pixels. They only hold where the disc follows the finger 1:1. Closing moves the disc about 1.5 times the finger (579 px of disc travel for 380 px of finger travel at 390 × 844), closing Waveboard moves the disc up while the finger moves down, and a phase swipe moves no disc at all. Progress units keep the spec's intent. "4 px" is 4 px of finger travel.

- [ ] **Step 1: Write the failing tests**
  - In `touch.spec.ts`, using `trace`:
    - `closing by drag stays smooth @touch`. On `/work/kbui`, trace a swipe from `at(0.5, 0.12)` to `at(0.5, 0.6)` over 400 ms, with `follow: 'disc'`. Then `checkTrace` with `{ axis: 'y', direction: 1, travel: 0.45 * innerHeight }`, and the URL is `/`.
    - `a phase swipe stays smooth @touch`. On `/work/kbui`, trace from `at(0.85, 0.12)` to `at(0.15, 0.12)` over 400 ms, with `follow: 'wipe'`. Use `{ axis: 'x', direction: -1, travel: 0.6 * stageWidth }`, where `stageWidth` is the open `[data-stage]`'s width. The URL is `/work/kbui/look`.
    - `checkTrace catches a reversal, a jump, a snap back and a slow settle @touch`. No page: four hand-made sample lists, each breaking exactly one rule, each make `checkTrace` throw. A clean list passes. This keeps the assertions from passing vacuously.
  - Without the tag, so it runs in all three desktop engines: `a mouse drag on an open project starts nothing`. On `/work/kbui`, `page.mouse` goes down at (640, 100), moves to (640, 500) in 10 steps, and goes up. The URL stays `/work/kbui`. This is a guard: it passes on arrival, so don't claim it as Red.
- [ ] **Step 2: Run the whole suite in the new engines to get the baseline**

  Run: `bunx playwright test --config=playwright.config.ts --project=mobile-webkit --project=mobile-firefox --project=desktop-webkit --project=desktop-firefox`

  Expected: the config has no such projects yet, so this errors. Add the four projects, then run again and record every failure, sorted into helper, test assumption or product. Run this outside any restricted sandbox: during planning, a sandboxed probe could not launch Firefox (`sandbox_extension_issue_file_to_process … Operation not permitted`), and WebKit rendered no `h1`. That evidence is inconclusive. Failures predicted from the code:
  - Every `swipe` test and the wave game `@touch` test fail outside Chromium, because `newCDPSession` is Chromium-only.
  - `drag down at the top of Read closes` touches y = 700, below the 659 px iPhone 15 viewport.
  - `phone link targets are at least 44 px across` passes `isMobile: true`, which Firefox rejects.
  - `foundations` reads `-webkit-tap-highlight-color`. Firefox has no such property [likely].
  - `a gallery swipe changes the shot and counter`: synthetic touches never scroll a strip, so the browser's own scroll-snap is not exercised.
  - `a cancelled drag on a link does not follow it` passes vacuously outside Chromium, because no click is synthesized.

- [ ] **Step 3: Fix the helpers and the test assumptions.** The assertions stay as they are.
  - Implement the `touch.ts` interfaces. Port `wave-game.spec.ts:272-299` to `finger`, and every hand-written coordinate in `touch.spec.ts` to `at()`.
  - Smoke phone context: `isMobile: browserName !== 'firefox'`.
  - `foundations`: assert the tap highlight only where `CSS.supports('-webkit-tap-highlight-color', 'transparent')`. Keep every other assertion in every engine.
  - Gallery swipe: when `!native(page)`, move the strip with `strip.scrollBy({ left: strip.clientWidth, behavior: 'smooth' })` instead of `swipe`. The counter and URL assertions stay. Add a one-line comment that synthetic touches cannot drive native scrolling (spec: "It doesn't prove the browser's own scroll arbitration").
  - Cancelled-link test: call `swipe(…, { click: true })`.
  - CI: rename the step to "Install Playwright browsers" and run `bunx playwright install --with-deps chromium webkit firefox`. In `docs/deploying.md:60`, use `bunx playwright install chromium webkit firefox`.
- [ ] **Step 4: Handle any product failure Red, then Green.** If a failure is the product (for example, a drag that closes in Chromium but not in WebKit):
  - Stop. The failing e2e test in that engine is the Red proof. Quote its error in the task report.
  - Add the smallest jsdom reproduction to `useTouchGesture.test.tsx` when the cause can be reproduced there. Run it and watch it fail.
  - Fix the app code. Rerun the engine and the whole unit suite.
  - Commit separately, with a message that names the behaviour and the engine, for example `Close a dragged project in WebKit`.

  One case is expected from the code. `WaveSea` calls `setPointerCapture` before `onLane`. A synthetic pointer has no active pointer, so WebKit and Firefox throw `NotFoundError` [likely], and the steer is lost.
  - Red: in `WaveGame.test.tsx`, `a failed pointer capture still steers`. Stub `setPointerCapture` to throw. A press at y 300 targets the low wave.
  - Fix: call `onLane` first, and wrap the capture in `try`.
  - Commit with `WaveSea.tsx` and the test: `Steer even when the browser refuses pointer capture`.
- [ ] **Step 5: Run all six projects**

  Run: `bunx playwright test --config=playwright.config.ts`

  Expected: every project passes, and both trace tests pass in `mobile`, `mobile-webkit` and `mobile-firefox`.

- [ ] **Step 6: Record the CI time.** Today's gate takes 1 min 41 s: browser install 14 s, e2e 37 s (run 47953747285). The job limit is 20 min. After the push, read the PR run's step times with `gh run view <id> --json jobs`, and report the install and e2e times. If the gate passes 10 min, set `workers: process.env.CI ? 2 : undefined` and report it. Do not split the job.
- [ ] **Step 7: Commit**

  ```bash
  git add playwright.config.ts tests/e2e/touch.ts tests/e2e/touch.spec.ts tests/e2e/wave-game.spec.ts tests/e2e/smoke.spec.ts .github/workflows/ci.yml docs/deploying.md
  git commit -S -m "Run every touch and desktop check in WebKit and Firefox too"
  ```

### Task 2: Which way each field slides open

**Files:**

- Modify: `app/eclipse/geometry.ts`, `app/eclipse/geometry.test.ts`
- Modify: `app/eclipse/gesture.ts`, `app/eclipse/gesture.test.ts`

**Interfaces:**

- Produces, in `geometry.ts`: `interface OpenDrag { field: number; axis: Axis; direction: 1 | -1; travel: number }` and `openDrags(l: Layout): OpenDrag[]`, in field order. `Axis` and `LOCK_RATIO` are type and value imports from `gesture.ts`. Export `LOCK_RATIO` there.
  - A slot's axis is the larger of `|dx|` and `|dy|`. The disc travels to `exit = (exitX, exitY)`, opposite the wedge, so `direction = sign(exit component on that axis)`, and `travel = |exit component on that axis|`, which keeps the disc under the finger along the axis.
  - A slot qualifies only if its larger component is at least `LOCK_RATIO` (1.2) times the smaller, because the recognizer cannot lock a near-diagonal.
  - **Ruling:** each `(axis, direction)` is used at most once. When two slots share one, the larger travel wins. If they tie within 1 px, neither slides, and both stay tap-only. The live catalog has two fields, so this only affects other field counts.
- Code-derived directions that the tests pin:
  - Phone, `layout({ width: 390, height: 844 }, 2)`: field 0 (Waveboard, wedge above) opens downward, `{ axis: 'y', direction: 1 }`. Field 1 (wedge below) opens upward, `direction: −1`. Both have travel `422 + 0.62 × 253.5 ≈ 579.17`.
  - Wide, `layout({ width: 1280, height: 800 }, 2)`: field 0 (wedge left) opens rightward, `{ axis: 'x', direction: 1 }`. Field 1 opens leftward, `direction: −1`. Both have travel `640 + 0.62 × 328 ≈ 843.36`.
- Produces, in `gesture.ts`: `DRIFT = 0.2` and `rubberBand(offset: number, limit: number): number`. It returns `sign(offset) · limit · (1 − 1 / (1 + DRIFT · |offset| / limit))`. Its slope at 0 is `DRIFT`, and it never reaches `limit`.

- [ ] **Step 1: Write the failing tests**
  - In `geometry.test.ts`:
    - `a phone slides the first field open downward and the second upward`. `toMatchObject` the phone values above, with travel `toBeCloseTo(579.17, 1)`.
    - `a wide screen slides the first field open rightward and the second leftward`. Use travel `toBeCloseTo(843.36, 1)`.
    - `a drag always follows the disc's own travel`. For counts 2 to 6, at 390 × 844 and at 1280 × 800, every drag's `direction` equals the sign of its slot's exit component on `axis`, its `travel` equals that component's absolute value, and no `(axis, direction)` pair repeats.
    - `three fields each get their own direction`. Count 3 gives 3 drags on both layouts.
    - `fields that share a direction stay tap-only`. Count 4 gives `[]` on both layouts, because every slot is diagonal. On the phone, count 5 has no drag for fields 0 or 1, which tie on downward travel.
  - In `gesture.test.ts`, `rubberBand moves a fifth at first and never reaches its limit`:
    - `rubberBand(0, 60)` is 0, and `rubberBand(1, 60)` is close to 0.2, to 2 digits.
    - `rubberBand(-100, 60) === -rubberBand(100, 60)`.
    - `rubberBand(1e6, 60) < 60`.
    - It increases across `[0, 10, 100, 1000]`.
- [ ] **Step 2: Run them to see them fail**

  Run: `bunx vitest run --config vitest.config.ts app/eclipse/geometry.test.ts app/eclipse/gesture.test.ts`

  Expected: FAIL, because `openDrags` and `rubberBand` are not exported.

- [ ] **Step 3: Implement** `openDrags` and `rubberBand` per the interfaces.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit**

  ```bash
  git add app/eclipse/geometry.ts app/eclipse/geometry.test.ts app/eclipse/gesture.ts app/eclipse/gesture.test.ts
  git commit -S -m "Work out which way each field's disc slides open"
  ```

### Task 3: Slide the eclipse to open a field

**Files:**

- Modify: `app/site/eclipse/useMotion.ts` (the `Scrub` type, `live.current`, `tick`, `idle`)
- Modify: `app/site/eclipse/useTouchGesture.ts` (pass the cross-axis offset)
- Modify: `app/site/eclipse/Eclipse.tsx` (`enabled`, the home surfaces)
- Test: `app/site/eclipse/useTouchGesture.test.tsx`, `tests/e2e/touch.spec.ts`

**Interfaces:**

- Consumes: `openDrags`, `rubberBand` and `DRIFT` (Task 2). Consumes `trace`, `checkTrace`, `at` and `swipe` (Task 1).
- Produces the changed `Scrub`:

  ```ts
  interface Scrub {
    begin(kind: 'close' | 'bio' | 'phase' | 'open', index?: number): void // phase index, or field index for 'open'
    move(progress: number, across?: number): void // across: finger px off the locked axis
    end(commit: boolean, velocity: number): void
    active(): boolean
  }
  ```

- In `useMotion`, `begin('open', field)`:
  - Does nothing unless `t.open === null`, `!t.about`, `field` is in range, and no scrub, pin or swipe is held.
  - The scrub drives `open[field]` as `progress`, not `1 − progress`.
  - `end` pins to `Number(commit)`, with `v = +velocity`. That is the mirror of `close`, which pins `commit ? 0 : 1` with `−velocity`.
- The pin needs no new rule, but its behaviour is pinned by tests:
  - **Commit:** the pin holds `open[field]` at 1 while the route is still home. The route change to the field moves `routeKey`, which clears the pin. The route then aims `open[field]` at 1 itself.
  - **Cancel:** the pin value 0 already equals the route target, so `pinHolds` is false at the next tick. `open[field]` springs back to 0 on `navigate` tuning, from the release velocity.
- Cross-axis drift: a separate spring pair at `TUNING.navigate`, added to `leanX` and `leanY` in the motion passed to `paint`.
  - While an open scrub moves, the pair `follow`s `rubberBand(across, 0.25 * l.r)`. It uses the pair's Y spring when the field's slot is horizontal (`|dx| ≥ |dy|`), and its X spring otherwise.
  - `end` `release`s the pair to 0 with velocity 0, and snaps it under reduced motion.
  - **Ruling:** the spec gives no limit, so use `0.25 · r`. A separate pair keeps the `point` tuning on `leanX` and `leanY` for hover.
- While an open scrub or its pin is held:
  - the peek amount is 0, so a pressed wedge doesn't stay enlarged under the drag;
  - `idle()` is false, so no wink starts.
- `useTouchGesture`'s `move` passes `across = s[cross] − first[cross]`, where `cross` is the axis that is not the winner's `spec.axis`.
- `Eclipse.tsx`:
  - `useTouchGesture` gets `enabled: true`.
  - When `!active && !place.bio && !target.closest(BIO_CONTROLS)` (and `ownsTouch` is false, as today), `surfaces` returns one surface per `openDrags(layout({ width: innerWidth, height: innerHeight }, fields.length))`. Each has `spec: { axis, direction, travel, slop: DEFAULT_SLOP }`, `oneWay: true`, `begin: () => scrub.begin('open', field)` and `commit: () => navigate(fields[field].href)`.

- [ ] **Step 1: Write the failing tests**
  - In `useTouchGesture.test.tsx`:
    - Add `const OPEN_TRAVEL = 422 + 0.62 * 253.5`.
    - Add `discAt(c)`, which parses the `translate(x px, y px)` of `[data-part='disc']`'s inline transform.
    - Start drags on `[data-part='plate']` unless the test says otherwise.
    - The tests:
      - `dragging the disc down opens the first field`. From `/`, drag (195, 300) to (195, 300 + 0.5 × OPEN_TRAVEL) and settle. The location is `/work/waveboard`, and `[data-part='back']` is focused.
      - `dragging the disc up opens the second field`. The location is `/work/kbui`.
      - `the field opens with the finger`. Use `lift: false` at 0.5 progress, then `settle(16)`. `stageOpen(c, 'waveboard')` is between 0.4 and 0.6. `discAt(c).y − rest.y` is within `0.1 × OPEN_TRAVEL` of `0.5 × OPEN_TRAVEL`.
      - `sideways movement drifts the disc with resistance`. Drag (195, 300) to (255, 300 + 0.3 × OPEN_TRAVEL) with `lift: false`, then `settle(16)`. `discAt(c).x − rest.x` is `toBeCloseTo(rubberBand(60, 0.25 * 253.5), 0)` and below `0.2 × 60`.
      - `a short slow open springs back`. Drag 60 px over 600 ms. The location stays `/`. After settling, `stageOpen(c, 'waveboard')` is 0, and the disc is at rest, drift included.
      - `a committed open holds until the route arrives, then lets go`. Flick 120 px over 80 ms. `--o` of Waveboard never falls on any 16 ms tick until settled, and the location is `/work/waveboard`. Then drag down to close it (Waveboard's close is a downward drag). The location is `/`, which proves the pin cleared.
      - `the bio toggle and contact links start no open drag`. Drag from `[data-part='line'] a` and from a `[data-part='rim']` link. The location stays `/`, and the moves are not prevented.
      - `reduced motion: an open drag snaps on release`. Under `stubReducedMotion(true)`, `--o` stays 0 mid-drag. On release it is 1 on the next tick, and the location is `/work/waveboard`.
      - Review Focus 1: `a drag that starts on a field opens by direction, not by the field touched`. Start on `[data-field='kbui']` and drag down 0.5 × OPEN_TRAVEL. `fireEvent.click` that field before any timer runs. The location is `/work/waveboard`.
      - Review Focus 2: `a second finger or a resize cancels an open drag`. In two sub-cases, after 0.4 progress, add a second touch, or dispatch `resize`. After settling, the location is `/`, Waveboard's `--o` is 0, and the disc is at rest.
      - Review Focus 3: `a held open drag keeps the other field still`.
        - Render `/` and `settle(16000)`. Winks start only after the roll call's quiet period, at the 14 s interval beat.
        - Hold at 0.4 progress with `lift: false`, `settle(100)`, and read `[data-field='kbui'] path`'s `d`.
        - `settle(8000)`. This spans the 21 s beat, which winks kbui today. Read `d` again: it matches.
      - Review Focus 4: `on a wide screen, dragging right opens the first field`. Use `stubViewport(1280, 800)` and drag (640, 400) to (640 + 0.5 × 843.36, 400). The location is `/work/waveboard`.
  - In `touch.spec.ts`:
    - In each test, assert first that the start point's `elementFromPoint` is not inside `[data-part='line'] a, [data-part='rim']`.
    - The tests:
      - `sliding the eclipse down opens Waveboard @touch`. From `/` (after `[data-live]`), swipe from `at(0.5, 0.3)` to `at(0.5, 0.7)` over 400 ms. The URL is `/work/waveboard`, and the back control is focused.
      - `sliding the eclipse up opens kbui @touch`. Swipe from `at(0.5, 0.7)` to `at(0.5, 0.3)`.
      - `a short slide springs back @touch`. Swipe 0.07 of the height over 600 ms. The URL stays `/`.
      - `opening by slide stays smooth @touch`. Trace the down slide with `follow: 'disc'`. Run `checkTrace` with `{ axis: 'y', direction: 1, travel: innerHeight / 2 + 0.62 * Math.min(innerWidth * 0.65, innerHeight * 0.36) }`, which is the phone layout's slot-0 travel.
    - Without the tag: `a mouse drag on the home disc opens nothing`. A guard: it passes on arrival.
- [ ] **Step 2: Run them to see them fail**

  Run: `bunx vitest run --config vitest.config.ts app/site/eclipse/useTouchGesture.test.tsx`

  Expected: the new tests FAIL. There is no `'open'` kind, and the home stage has no surfaces.

- [ ] **Step 3: Implement** per the interfaces.
- [ ] **Step 4: Run the unit suite and every engine**

  Run: `bun run test && bunx playwright test --config=playwright.config.ts`

  Expected: PASS in all six projects. Every existing scrub test stays green.

- [ ] **Step 5: Commit**

  ```bash
  git add app/site/eclipse/useMotion.ts app/site/eclipse/useTouchGesture.ts app/site/eclipse/Eclipse.tsx app/site/eclipse/useTouchGesture.test.tsx tests/e2e/touch.spec.ts
  git commit -S -m "Slide the eclipse to open a field"
  ```

### Task 4: A calmer wave drag, a lane highlight and no focus box on tap

**Files:**

- Modify: `app/eclipse/wave-runner.ts`, `app/eclipse/wave-runner.test.ts`
- Modify: `app/site/eclipse/WaveSea.tsx`, `app/site/eclipse/wave-game.css`
- Test: `app/site/eclipse/WaveGame.test.tsx`, `tests/e2e/wave-game.spec.ts`

**Interfaces:**

- Produces, in `wave-runner.ts`: `LANE_HYSTERESIS = 20` and `steerLane(y: number, from: Lane): Lane`.
  - The bands are `[12, 124)`, `[124, 236)` and `[236, 348)`, as for `laneAt`.
  - Moving down, it returns the furthest lane `l` in `(from, laneAt(y)]` with `y ≥ top(l) + 20`. Moving up, it returns the furthest lane `l` in `[laneAt(y), from)` with `y ≤ bottom(l) − 20`. Otherwise it returns `from`.
- `WaveSea`:
  - `DRAG_START_PX = 16`. The press ref keeps `{ id, lane, x, y, at, dragging }`.
  - `pointermove` does nothing until `hypot(clientX − x, clientY − y) ≥ 16`. It then sets `dragging` and steers with `steerLane(y, press.lane)`, once per lane change, while `dragSteer` is true.
  - `pointerdown` calls `e.preventDefault()` for every pointer it accepts (mouse, touch and pen), so a press never moves focus. Keyboard `:focus-visible` is untouched.
  - State `held: Lane | null` puts `data-held` on that lane's `.sea-hit` rect. It is set on press and on each steer, and cleared on release at `max(0, 150 − (now − at))` ms. **Ruling:** "a quick tap flashes the band for 150 ms" means the highlight lasts at least 150 ms from the press.
  - The highlight is decorative. No `aria-*` attribute changes with it.
- CSS: `.sea-hit[data-held] { fill: currentColor; fill-opacity: 0.1; }`, with no transition, so the 150 ms flash stays crisp.

- [ ] **Step 1: Write the failing tests**
  - In `wave-runner.test.ts`, `steerLane needs 20 units inside the new band`:
    - `steerLane(143, 0)` is 0, and `steerLane(144, 0)` is 1.
    - `steerLane(105, 1)` is 1, and `steerLane(104, 1)` is 0.
    - `steerLane(240, 0)` is 1, and `steerLane(256, 0)` is 2.
    - `steerLane(-50, 2)` is 0, `steerLane(400, 0)` is 2, and `steerLane(200, 1)` is 1.
  - In `WaveGame.test.tsx`:
    - Let `withTouchSea` take `{ scale = 1 }`, used as the inverse CTM's `d`.
    - Update `dragging crosses lanes while running and not while paused`: the first move goes to y 150, not 130. 130 is only 6 units inside the middle band, which the spec's hysteresis now ignores. Its assertions are unchanged.
    - The new tests:
      - `a wobble under 16 px stays one tap`. With `scale: 4`, press at clientY 30 (y 120, high). A move to clientY 38 (y 152) keeps high. A move to clientY 47 (17 px away, y 188) steers middle.
      - `a boundary jitter cannot flip lanes`. Press at 20, then move to 150 (middle), 120 (still middle), 130 (still middle) and 100 (high).
      - `the pressed lane is highlighted and follows the drag`. Press at 300: only the low rect has `data-held`. Move to 150: only the middle rect has it. Lift after `advanceTimersByTime(400)`, then `advanceTimersByTime(0)`: no rect has it.
      - `a quick tap flashes its lane for 150 ms`. Press and lift at 300. `data-held` is present at 149 ms and gone at 150 ms.
      - `the highlight is not announced`. The low rect's `role`, `aria-label` and `aria-pressed` are the same with and without `data-held`.
      - `a pointer press never moves focus`. `fireEvent` of `pointerdown` returns `false` (prevented) for `pointerType: 'mouse'` and for `'touch'`.
  - In `wave-game.spec.ts`:
    - Review Focus 5: `after a mouse press the arrow keys still steer`, without the tag. jsdom never moves focus on a press, so this needs a browser. Open the game, click "Ride the low wave" with the mouse, then press `ArrowUp`. The middle wave becomes `aria-pressed`.
    - `a tapped lane leaves no focus box @touch`. Tap "Ride the low wave". `.sea-hit:focus-visible` has count 0, and `document.activeElement` is not a `.sea-hit`.
    - `keyboard focus on a lane keeps its outline`, without the tag. Press Tab until `document.activeElement` is a `.sea-hit`, at most 8 times. `.sea-hit:focus-visible` has count 1.
    - `a held lane is highlighted @touch`. `finger` down on the low band: the low `.sea-hit` has `data-held`. Lift: it is cleared within 1 s.
- [ ] **Step 2: Run them to see them fail**

  Run: `bunx vitest run --config vitest.config.ts app/eclipse/wave-runner.test.ts app/site/eclipse/WaveGame.test.tsx`

  Expected: FAIL.

- [ ] **Step 3: Implement** per the interfaces.
- [ ] **Step 4: Run the unit suite and every engine**

  Run: `bun run test && bunx playwright test --config=playwright.config.ts`

  Expected: PASS. If one engine still focuses a tapped lane, that is a product failure: follow Task 1 Step 4.

- [ ] **Step 5: Commit**

  ```bash
  git add app/eclipse/wave-runner.ts app/eclipse/wave-runner.test.ts app/site/eclipse/WaveSea.tsx app/site/eclipse/wave-game.css app/site/eclipse/WaveGame.test.tsx tests/e2e/wave-game.spec.ts
  git commit -S -m "Calm the wave drag, light the pressed lane and keep taps free of focus boxes"
  ```

### Task 5: Wave cues that match the pointer

**Files:**

- Modify: `app/site/eclipse/WaveGame.tsx`, `app/site/eclipse/WaveSea.tsx`, `app/site/eclipse/wave-game.css`
- Modify: `app/site/eclipse/test-site.tsx` (a media stub that reads the query)
- Create: `app/site/eclipse/WaveGame.touch.test.tsx`
- Test: `app/site/eclipse/WaveGame.test.tsx`, `tests/e2e/wave-game.spec.ts`

**Interfaces:**

- Produces, in `test-site.tsx`: `stubMedia(m: { reduced?: boolean; coarse?: boolean }): void`. Its `matchMedia` answers `reduced` for queries containing `prefers-reduced-motion`, `coarse` for `(pointer: coarse)`, and `false` otherwise. `stubReducedMotion(r)` becomes `stubMedia({ reduced: r })`. Today's stub answers every query alike, so reduced-motion tests would silently switch to touch cues.
- `WaveGame`:
  - It keeps a module-level `let touchSeen = false` and `const [touch, setTouch] = useState(() => touchSeen || (window.matchMedia?.('(pointer: coarse)').matches ?? false))`.
  - `onPointerDownCapture` on `.crest-game` with `pointerType === 'touch'` sets both.
  - **Ruling:** "for the rest of the visit" means the page session. The flag lives in memory, not in storage, which fits the game's cookie-consent rules.
- In touch mode:
  - the `.wave-cues` arrow group is not rendered;
  - `WaveSea` gets `cue: Lane | null`, which is 0 while `cue === 'up'`, 2 while `cue === 'down'`, and `null` otherwise or when not in touch mode;
  - `WaveSea` sets `data-cue` on that lane's rect, and draws `<circle className="wave-tap" aria-hidden="true">` centred on the band.
- Timing is unchanged in both modes: 750 ms per cue, then play.
- **Ruling:** the group's `aria-label` drops "arrow", so it reads right in both modes: `Waveboard. Collect the rings and dodge the triangles. Play starts after the two cues. Tap or drag across the waves, or use the up and down arrows.`
- CSS:
  - `.sea-hit[data-cue]` uses the `data-held` fill.
  - `.wave-tap` is `fill: currentColor` at 0.5 opacity. It pulses with a `wave-cue-emphasis`-like scale only under `prefers-reduced-motion: no-preference`.

- [ ] **Step 1: Write the failing tests**
  - In `WaveGame.test.tsx`: `a coarse pointer gets wave cues: top, then bottom, then play`.
    - Set `stubMedia({ coarse: true })`. There is no `Steer` group.
    - The high-wave rect has `data-cue`, and one `.wave-tap` exists.
    - At 750 ms, the low-wave rect has it.
    - At 1500 ms, no rect has `data-cue`, there is no `.wave-tap`, and "Round score" reads `0`.
  - The existing `the arrow cues teach up, then down, then start the course hands-free` must still pass under `stubMedia({})`.
  - In the new `WaveGame.touch.test.tsx`, so the module flag starts clean (Vitest isolates modules per file):
    - `a mouse press keeps the arrow cues`.
    - `the first touch press switches to wave cues for the rest of the visit`, kept last in the file:
      - With a fine pointer, open the game: the arrows show.
      - A `pointerdown` with `pointerType: 'touch'` on the sea steers and starts play.
      - Leave with "Back to board" and reopen: the high-wave rect has `data-cue`, and there is no `Steer` group.
  - In `wave-game.spec.ts`:
    - `wave cues match the pointer @touch`. Read `matchMedia('(pointer: coarse)').matches` in the page.
      - If it is true, expect the high band's `data-cue`, then the low band's, and no `Steer` group.
      - Otherwise, expect the `Steer` group. Then tap a lane, leave with "Back to board", reopen the game, and expect wave cues.
    - Update `the first tap teaches steering and a reduced-motion round counts each ring once`. Tap "Ride the high wave" where it tapped "Move up", and "Ride the low wave" where it tapped "Move down". These run the same `choose(0)` and `choose(2)`. On a touch page the arrows are gone after the first in-game tap. Its assertions are unchanged.
- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement** per the interfaces.
- [ ] **Step 4: Run** `bun run test && bunx playwright test --config=playwright.config.ts`. Expected: PASS in all six projects.
- [ ] **Step 5: Commit**

  ```bash
  git add app/site/eclipse/WaveGame.tsx app/site/eclipse/WaveSea.tsx app/site/eclipse/wave-game.css app/site/eclipse/test-site.tsx app/site/eclipse/WaveGame.test.tsx app/site/eclipse/WaveGame.touch.test.tsx tests/e2e/wave-game.spec.ts
  git commit -S -m "Teach the wave game by touch on touch screens"
  ```

### Task 6: Docs and the full gate

**Files:**

- Modify: `docs/architecture.md` (the "Motion and interaction" table)
- Modify: the spec's device checklist, only to record results

- [ ] **Step 1: Update the architecture table.** This plan adds no app module, so add no row. Extend the existing row text:
  - The `geometry.ts` row becomes "Disc size, field shapes, link positions, space for the bio, and which way each field slides open".
  - The `gesture.ts` row becomes "Recognizing drags and rubber-band resistance".

  If execution created a new module after all, add a row for it.
- [ ] **Step 2: Bring in current main.** Run `git fetch origin main`, then merge `origin/main` without rewriting signed history. Rerun anything the merge touched.
- [ ] **Step 3: Run the repository gate**

  Run: `CI=1 bun run check && bun run typecheck`

  Expected: lint, build, unit, integration and e2e pass in all six projects, and typecheck passes. `check` does not typecheck, but CI does.

- [ ] **Step 4: Record the device checklist.** List the spec's "On a real device" items and Revision 3's additions in the PR 177 description, each marked checked or not checked:
  - slide the eclipse up and down on the home screen;
  - the lane highlight and the tap cues;
  - no focus box after tapping a lane.

  Add the Task 1 CI timings.
- [ ] **Step 5: Commit** with the message `Document sliding open and the cross-engine checks`.
