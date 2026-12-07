# Eclipse Phases Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An open project on kcb.pro switches between Try, Watch, Look and Read in its one window, using moons that orbit the disc.

**Architecture:** Phases are derived from content a project already has, carried on `Field`, and named by the URL. Pure geometry places the moons and the reveal circle; the existing spring loop and `paint` draw them; small React components hold each phase's content. Nothing changes for a project with one phase.

**Tech Stack:** React 19, React Router 7, Vite, Bun, Vitest (jsdom), Playwright, Cloudflare Pages.

**Spec:** `docs/superpowers/specs/2026-12-06-eclipse-ii-build-spec.md`, §15 (and the phase glyph table in §14, the path table in §7). Behaviour reference: `docs/design/2026-12-06-signal-and-legend/eclipse-4.html`.

## Global Constraints

- Start from freshly fetched `origin/main`, **after** `KhallilB/kcb.pro#167` and any follow-up to its seam have merged (they change `eclipse.css`, `geometry.ts`, `paint.ts`, `Fields.tsx`). If they have not, stop and ask.
- Two stacked PRs: `khallil/eclipse-phases-core` (Tasks 1–5, no visible change) then `khallil/eclipse-phases-ui` (Tasks 6–10).
- Every commit `git commit -S`, verified through GitHub's raw commit API after each push. No AI attribution, no `Co-authored-by`.
- Behaviour changes are test-first: see each test fail before writing the code.
- Phase order is fixed: `try`, `watch`, `look`, `read`. A phase exists only when its content does (spec §15.1).
- A project with one phase must render, route and prerender exactly as it does on `main`.
- No video bytes are requested before play is pressed. No autoplay, ever.
- Every number in a test below comes from spec §15 or §14. Do not round differently.
- Before each PR: `bun run lint && bun run typecheck && bun run test && bunx playwright test`.

## Review Focus

1. **One phase.** A project with only `try` shows no moons, has no `<nav>` for views, and `/work/<slug>/read` is 404. Test in Tasks 2, 6, 10.
2. **A phase the project lacks, or its first phase as a path.** `/work/kbui/watch` and `/work/waveboard/try` are 404, in the router and in the prerendered output. Test in Tasks 2, 10.
3. **Video traffic and sound.** No request for the `.webm` or `.mp4` before play; the video pauses on leaving Watch, on closing the project and on browser Back. Test in Tasks 7, 10.
4. **Small phone.** At 320 × 568 the grown Read window stays on screen and clear of the moons by 18 px. Test in Tasks 4, 10.
5. **JavaScript off, and reduced motion.** `/work/waveboard/watch` without JavaScript shows the video with the browser's controls and links to the other phases. With reduced motion a phase change lands at once and there is no roll call. Test in Tasks 5, 10.

## File structure

| File | Responsibility |
|---|---|
| `app/portfolio/domain/types.ts` | `PhaseId`; video fields on `Media` |
| `app/portfolio/domain/validate.ts` | a video needs a poster; one video per project |
| `app/eclipse/phases.ts` (new) | which phases a project has; names; the story for Read |
| `app/eclipse/fields.ts` | `Field` carries phases and their content; `Place.phase`; paths |
| `app/eclipse/marks.ts` | the four phase glyphs |
| `app/eclipse/geometry.ts` | `orbit`, `wipeCircle`, `readRoom` |
| `app/eclipse/spring.ts`, `frame.ts` | new tunings; per-frame phase values |
| `app/site/eclipse/Orbit.tsx` (new) | the moons as links |
| `app/site/eclipse/phases/Watch.tsx`, `Look.tsx`, `Read.tsx` (new) | one phase's content each |
| `app/site/eclipse/Stage.tsx` | the window's layers |
| `app/site/eclipse/paint.ts`, `useMotion.ts`, `Eclipse.tsx` | draw, animate, wire to the URL |
| `app/styles/eclipse.css` | styles, the no-script layout for phases |
| `public/media/` | the Waveboard video and still |

---

## PR 1 — `khallil/eclipse-phases-core`

### Task 1: Content model and the Waveboard video

**Files:** Modify `app/portfolio/domain/types.ts`, `validate.ts`, `validate.test.ts`, `app/portfolio/content/projects.ts`. Add `public/media/waveboard-walkthrough.webm`, `public/media/waveboard-board.png`.

**Interfaces — produces:**
```ts
export type PhaseId = 'try' | 'watch' | 'look' | 'read'
export interface Media { /* existing fields */ poster?: string; mp4?: string }
```

- [ ] **Step 1: failing tests** in `validate.test.ts`:
  - `a video without a poster is an error` → errors contain `waveboard shot 1 needs a poster`.
  - `two videos on one project is an error` → errors contain `waveboard has more than one video`.
  - `a video with a poster passes`.
- [ ] **Step 2:** run `bunx vitest run app/portfolio/domain/validate.test.ts`; expect the two error tests to fail.
- [ ] **Step 3:** add the type fields and the two rules in `validate.ts` beside `mediaErrors`.
- [ ] **Step 4:** copy `~/proj/waveboard-docs/portfolio/waveboard/walkthrough.webm` and `board.png` to the two `public/media/` names above. If `ffmpeg` is installed, also write `waveboard-walkthrough.mp4` (`ffmpeg -i in.webm -c:v libx264 -crf 23 -pix_fmt yuv420p -c:a aac -movflags +faststart out.mp4`); if not, skip it and record that in the PR.
- [ ] **Step 5:** add to Waveboard in `projects.ts`:
```ts
media: [{
  kind: 'video',
  src: '/media/waveboard-walkthrough.webm',
  poster: '/media/waveboard-board.png',
  alt: 'A 110-second walkthrough of Waveboard on a sample project: blocked work, waves, a review, a merge, and the next task starting.',
  width: 1600,
  height: 900,
}],
```
  Add `mp4: '/media/waveboard-walkthrough.mp4'` only if the file was made.
- [ ] **Step 6:** run the test file and `bun run test`; all pass. Commit: `feat: add the Waveboard walkthrough to the catalog`.

### Task 2: Phases on fields and in paths

**Files:** Create `app/eclipse/phases.ts`, `phases.test.ts`. Modify `app/eclipse/fields.ts`, `fields.test.ts`.

**Interfaces — produces:**
```ts
// phases.ts
export const PHASE_ORDER: PhaseId[] = ['try', 'watch', 'look', 'read']
export const PHASE_NAME: Record<PhaseId, string> // Try, Watch, Look, Read
export interface Story { lead: string; sections: BriefSection[]; credit: string }
export function phasesFor(p: { field?: FieldSpec; media?: Media[]; brief?: BriefSection[] }): PhaseId[]
export function storyFor(p: Project): Story // credit = `${role} · ${stack.join(', ')}`

// fields.ts
export interface Field { /* existing */ phases: PhaseId[]; video: Media | null; shots: Media[]; story: Story | null }
export interface Place { side: Side; open: string | null; bio: boolean; phase: PhaseId | null }
```
`Place.phase` is the phase shown, never null while `open` is set; null otherwise. `pathOf` is unchanged and ignores `phase`. A phase's address comes from
`export function phasePath(field: Field, phase: PhaseId): string`, which is `field.href` for the field's first phase and `` `${field.href}/${phase}` `` otherwise. `placeOf` and `sitePaths` follow spec §7.

- [ ] **Step 1: failing tests.**
  - `phases.test.ts`: Waveboard → `['try', 'watch', 'read']`; kbui → `['try', 'look', 'read']`; a project with `demo: 'none'`, one image and no brief → `['look']`; a study (no media, no brief) → `['try']`; `storyFor(waveboard).credit` → `'Design and engineering · TypeScript, Node.js, React, Git, MCP'`.
  - `fields.test.ts`: `placeOf('/work/waveboard', content)` → phase `'try'`; `placeOf('/work/waveboard/watch', content)` → phase `'watch'`; `placeOf('/work/kbui/watch', content)`, `placeOf('/work/waveboard/try', content)` and `placeOf('/work/waveboard/nope', content)` → `null`; `phasePath(waveboardField, 'read')` → `'/work/waveboard/read'` and `phasePath(waveboardField, 'try')` → `'/work/waveboard'`; `sitePaths(content)` contains `/work/waveboard/watch`, `/work/waveboard/read`, `/work/kbui/look`, `/work/kbui/read` and no path ending `/try`.
- [ ] **Step 2:** run both files; expect failures.
- [ ] **Step 3:** implement. Existing code that builds a `Place` gets `phase: null`. `phasesFor` gives `try` when the demo is not `none` or when no other phase exists.
- [ ] **Step 4:** `bun run test` and `bun run typecheck` pass. Commit: `feat: derive project phases and name them in the path`.

### Task 3: Phase glyphs

**Files:** Modify `app/eclipse/marks.ts`, `marks.test.ts`.

**Interfaces — produces:** `export const PHASE_GLYPHS: Record<PhaseId, IconDef>` with the parts in spec §14's phase table.

- [ ] **Step 1: failing tests:** `posed(PHASE_GLYPHS.try, 0)` has radii 8.5 and 2.2, and at 1 has 6.6 and 3.5; `posed(PHASE_GLYPHS.watch, 1)` puts both moving lines at `x1 = x2 = 15.5`; `posed(PHASE_GLYPHS.read, 1)` ends every line at `x2 = 19.5`; every phase glyph has at most five parts.
- [ ] **Step 2–4:** fail, add the data, pass. Commit: `feat: add the four phase glyphs`.

### Task 4: Geometry for the moons, the reveal and Read's room

**Files:** Modify `app/eclipse/geometry.ts`, `geometry.test.ts`.

**Interfaces — produces:**
```ts
export interface Orbit { moons: { x: number; y: number }[]; label: { x: number; y: number; anchor: 'middle' | 'end' } }
export function orbit(l: Layout, slot: Slot, discX: number, discY: number, count: number, open: number): Orbit
export function wipeCircle(moon: { x: number; y: number }, box: { left: number; top: number; width: number; height: number }): { ox: number; oy: number; r0: number; r1: number }
export function readRoom(l: Layout, view: Viewport, slot: Slot, below: number): number // extra window height, 0 unless l.tall
```

- [ ] **Step 1: failing tests** (two fields, `open = 1`, disc at its open position `l.cx + slot.exitX`, `l.cy + slot.exitY`):
  - 1024 × 768, slot 0, three moons → rounded centres `(877, 326)`, `(872, 384)`, `(877, 442)`; label anchor `'middle'` and above the first moon.
  - 375 × 812, slot 0, three moons → equal spacing, increasing `x`, all `y` equal for the outer two; label anchor `'end'` and left of the first moon by `D/2 + 12`.
  - `open = 0` → every moon is 0.9 rad further round the orbit than at `open = 1`.
  - `wipeCircle({ x: 700, y: 100 }, { left: 0, top: 0, width: 400, height: 250 })` → `ox 700`, `oy 100`, `r0 300`, `r1` = distance to `(0, 250)`.
  - `readRoom` is 0 for a wide layout; at 375 × 812 it is positive and `stageY + (base + below + extra)/2 ≤ moonTop − 18`; at 320 × 568 the same holds and `stageY − (base + below + extra)/2 ≥ 12`.
- [ ] **Step 2–4:** fail, implement from spec §15.3–15.4, pass. Commit: `feat: place phase moons and size the reveal`.

### Task 5: Springs and per-frame values

**Files:** Modify `app/eclipse/spring.ts`, `frame.ts`, `frame.test.ts`.

**Interfaces — produces:** `TUNING.wipe = [70, 14]`, `grow = [60, 15.5]`, `moon = [90, 17]`, `label = [120, 20]`, `play = [90, 17]`.
`Motion` gains `wipe: number[]`, `grow: number[]`, `moon: number[]` (4), `label: number`, `play: number`. `Frame` gains `orbitOpacity`, `moon: number[]` (clamped 0–1), `label`, `play`, `wipe: number[]`, `grow: number[]`.

- [ ] **Step 1: failing tests:** `orbitOpacity` is `clamp(1.6·open − 0.6)` of the most open field (0 at 0.375, 1 at 1); moon and wipe values are clamped to 0–1 when a spring overshoots; with every spring at rest and nothing open, `orbitOpacity` is 0.
- [ ] **Step 2–4:** fail, implement, pass. Existing `Motion` literals in tests gain the new keys at rest. Commit: `feat: carry phase motion through the frame`.

**PR 1 check:** the site looks and behaves exactly as before. Open the PR with the four-section body.

---

## PR 2 — `khallil/eclipse-phases-ui`

### Task 6: The moons

**Files:** Create `app/site/eclipse/Orbit.tsx`, `Orbit.test.tsx`.

**Interfaces — consumes:** `phasePath`, `PHASE_NAME`, `PHASE_GLYPHS`. **Produces:** `Orbit({ field, phase, onPoint }: { field: Field | null; phase: PhaseId | null; onPoint(index: number | null): void })`.
Renders nothing when `field` is null or has one phase. Otherwise `<nav data-part="orbit" aria-label="<name> views">` holding one SVG with, per phase, an `<a data-moon="<id>">` (React Router `Link`, `replace`) containing `hit`, `fill`, `ring` circles and a `glyph` group at pose 0, then one `<text data-part="phase-name" aria-hidden="true">`.

- [ ] **Step 1: failing tests:** Waveboard on `watch` → three links named Try, Watch, Read with hrefs `/work/waveboard`, `/work/waveboard/watch`, `/work/waveboard/read`; only Watch has `aria-current="page"`; a one-phase field renders no `nav`; focus on a link calls `onPoint(index)` and blur calls `onPoint(null)`.
- [ ] **Step 2–4:** fail, implement, pass. Commit: `feat: add the phase moons`.

### Task 7: The three new phases

**Files:** Create `app/site/eclipse/phases/Watch.tsx`, `Look.tsx`, `Read.tsx`, `phases.test.tsx`.

**Interfaces — produces:**
`Watch({ video, name, active, onPlaying }: { video: Media; name: string; active: boolean; onPlaying(playing: boolean): void })`,
`Look({ shots }: { shots: Media[] })`, `Read({ story, name }: { story: Story; name: string })`. Each root carries `data-phase="<id>"`.

- [ ] **Step 1: failing tests.**
  - Watch: the `<video>` has `preload="none"`, `playsinline`, the poster, the `alt` as `aria-label`, no `autoplay`; sources are WebM then MP4 when `mp4` is set; rendered with `renderToString` it has `controls`, rendered in the browser it has none until play. A button named `Play the Waveboard walkthrough` calls `play()` (spy on `HTMLMediaElement.prototype.play`) and is then removed; when `active` turns false, `pause()` is called; `play` and `pause` events call `onPlaying(true)` and `onPlaying(false)`.
  - Look: the first shot and its caption show; `Next shot` moves on and wraps from last to first; `Previous shot` wraps from first to last; one dot per shot with the current one marked; images have `loading="lazy"` and their `alt`.
  - Read: a region named `About Waveboard`; the lead is `about`; one heading per brief section in order; the credit line is last.
- [ ] **Step 2–4:** fail, implement, pass. Commit: `feat: add the Watch, Look and Read phases`.

### Task 8: The window's layers

**Files:** Modify `app/site/eclipse/Stage.tsx`, `Stage.test.tsx`, `app/site/eclipse/demos/index.tsx` only if the demo's own `data-part="window"` must move to the wrapper.

**Interfaces — produces:** `Stage({ field, open, phase, onPlaying })`. One `data-part="window"` holding one `data-layer="<id>"` per phase in order; the current one is not `inert`, the rest are. A one-phase field renders the same markup as `main` plus a single `data-layer="try"` wrapper.

- [ ] **Step 1: failing tests:** Waveboard on `read` has three layers, only `read` not inert; kbui on `try` has `try`, `look`, `read`; a closed stage has every layer inert; the name, line and links still follow the window.
- [ ] **Step 2–4:** fail, implement, pass. Commit: `feat: give the project window a layer per phase`.

### Task 9: Paint and motion

**Files:** Modify `app/site/eclipse/paint.ts`, `paint.test.ts`, `useMotion.ts`.

**Interfaces — consumes:** `orbit`, `wipeCircle`, `readRoom`, `PHASE_GLYPHS`, the new `Frame` values.
**Produces:** `Targets` gains `phase: number | null` (index into the open field's phases), `moon: number | null` (pointed), `playing: boolean`. `paint` sets, for the top field: each moon's `transform` and circle radii from spec §15.3, glyph colour, the name's position, anchor and opacity, the nav's opacity; for each field: the window's height, each layer's `visibility`, `z-index` and `clip-path` from spec §15.4.

- [ ] **Step 1: failing tests** in `paint.test.ts` (1280 × 800, Waveboard open):
  - at rest on `try`: the first moon's fill opacity is 1 and the others 0; the name reads `Try`; no layer has a clip path.
  - mid-change to `watch` (`wipe 0.5`): the `watch` layer has `clip-path: circle(…px at …px …px)` and sits above `try`, which is still visible; at `wipe 1` there is no clip path and `try` is hidden.
  - nothing open: the nav's opacity is 0.
  - 375 × 812 on `read` with `grow 1`: the window is taller than `0.625 ×` its width.
- [ ] **Step 2:** fail.
- [ ] **Step 3:** implement `paint`. In `useMotion`: one `wipe` and `grow` spring per field, four `moon` springs, `label`, `play`. When `targets.phase` changes for the open field, set that field's `wipe` to 0 and target 1, and measure the reveal with `wipeCircle` from the moon's painted position and the window's `getBoundingClientRect()`. On a first mount with a project open, `wipe` starts at 1. Roll call: 640 ms after opening, 330 ms per moon, skipped when a moon is pointed at or motion is reduced (reuse the existing `pulse` helper and its idle rule, with "a project is open" allowed for these springs).
- [ ] **Step 4:** pass; `bun run test`. Commit: `feat: paint and animate project phases`.

### Task 10: Wire to the URL, style, prerender, end to end

**Files:** Modify `app/site/eclipse/Eclipse.tsx`, `Eclipse.test.tsx`, `app/styles/eclipse.css`, `app/site/meta.ts` (+ test), `tests/e2e/smoke.spec.ts`, `docs/content.md`.

- [ ] **Step 1: failing tests.**
  - `Eclipse.test.tsx`: at `/work/waveboard/watch` the Watch layer is the live one and the Watch moon is current; pressing a moon navigates with `replace` (history length unchanged); pressing the current Watch moon toggles the video; the tab order after the back link is the moons, then the window.
  - `meta.test.ts`: `/work/waveboard/read` has the same title and description as `/work/waveboard`.
  - `smoke.spec.ts`:
    - `a project's moons switch its window`: open Waveboard, press Watch → URL ends `/work/waveboard/watch`, the play button is visible; press Read → the write-up's first heading `The problem` is visible; browser Back → URL is `/`.
    - `no video is fetched before play`: record requests; open `/work/waveboard/watch`; expect none matching `/waveboard-walkthrough\./`; press play; expect one.
    - `the video stops when you leave it`: play, press Read → `video.paused` is true.
    - `a phase a project lacks is 404`: `/work/kbui/watch`, `/work/waveboard/try`.
    - `kbui's shots step and wrap`.
    - `phone: Read gets a taller window and stays clear of the moons` at 375 × 812 and 320 × 568.
    - in `with JavaScript off`: `/work/waveboard/watch` has a `video[controls]` and links named Try and Read; `/work/kbui/look` shows three images.
    - with `reducedMotion: 'reduce'`: after pressing Read, no layer has a `clip-path`.
    - in `before the app script runs`: `/work/waveboard/watch` holds the field colour and shows no video.
- [ ] **Step 2:** fail.
- [ ] **Step 3:** implement. `Eclipse.tsx`: read `place.phase`, pass phase and `onPlaying` down, render `<Orbit>` after the back link, add the phase links to the `plain` nav. `eclipse.css`: the styles from the specimen's Phases block (layers, play disc, Look strip and dots, Read panel and its sticky fade, orbit), the no-script rules (current layer in normal flow, others hidden, video with controls, shots stacked), and extend the pre-hydration hold to phase paths (it already keys on `data-place='field'`). Document in `docs/content.md` how a project gains a phase.
- [ ] **Step 4:** `bun run lint && bun run typecheck && bun run test && bunx playwright test` all pass.
- [ ] **Step 5:** look at it in a local build at 1280 × 800, 1024 × 768, 375 × 812 and 320 × 568: open, roll call, each change of phase, play and pause, Back. Then Safari and Firefox if available; say in the PR which were not checked.
- [ ] **Step 6:** Commit: `feat: open project phases from the URL`. Open the PR.

## Decisions for the user

| Decision | Default taken | Why it is yours |
|---|---|---|
| MP4 copy of the video | Ship WebM only if `ffmpeg` is still missing | Older iPhones may not play WebM |
| Browser Back inside a project | Leaves the project in one step | The alternative steps back through phases |
| A text account of the video for blind visitors | None beyond `alt` and Read | Needs words only you can sign off |
| Studies | One phase, unchanged | Not designed yet |
