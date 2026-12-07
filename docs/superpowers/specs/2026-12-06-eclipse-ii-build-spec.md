# kcb.pro — Eclipse II build spec

Status: **direction approved by the user 2026-12-06; draft 9 approved and folded in the same day. This file is the single source for the build.**
**Draft 10 (Phases, §15) approved by the user 2026-12-06, after §1–§14 were built and deployed. §15 is an addition to the live site.**
It replaces `2026-12-06-portfolio-redesign-design.md`, which is now only a record of drafts 1–8.
Base: `origin/main` at `ddd2b51` (re-fetch before starting; see the plan).

Reference specimen (throwaway, behaviour reference only, do not copy its structure):
`docs/design/2026-12-06-signal-and-legend/eclipse-3.html` (draft 9; `eclipse-2.html` is the earlier draft 8, kept as a record). Serve the folder to use it:
`python3 -m http.server 4319 --bind 127.0.0.1 --directory docs/design/2026-12-06-signal-and-legend`.
Visual record of the choice: `design-doc.html` in the same folder.
Phases (§15) reference: `eclipse-4.html` (draft 10) in the same folder; its media sits in `media/` beside it.

Tags: `[computed]` ran a script on 2026-12-06. `[specimen]` value taken from the working specimen.
`[decision]` chosen here. `[open]` the user has not decided; a default is given.

## 1. What is being built

One screen. Flat colour fields cut through the centre, one per project, each with a large icon.
A black disc sits on the centre and holds the only words: name and one line. Four link icons sit
on the disc's lower rim. Point at a field: it takes room and its icon plays. Click it: the disc
rolls off, the field fills the screen and shows a demo. Press the + after the line: the disc
grows and the bio continues underneath. The site replaces every current page.

Rules that bind every task:
1. Three kinds of thing on screen: fields, the disc, and (when open) one stage. None small.
   A stage with more than one phase also has its moons (§15); they belong to the disc, as the link moons do.
2. Flat colour only. No gradients, shadows, borders as decoration, or cards.
3. Words on screen: name, one line, the side switch, the name of the one link being pointed at,
   a project name and its one line and links, the bio. Nothing else.
   Inside an open project's window (§15) only: the name of the one phase pointed at or shown, a screenshot's caption, the write-up.
4. Every move is a circle rolling, turning, growing, or a thing taking room from its neighbours,
   on the shared spring (§6).
5. Controls behave conventionally: links are links, buttons are buttons, Escape closes, Back goes back.
6. Every picture is drawn by the icon rule (§14). No brand logos, no photographs on the home screen.

## 2. Content model `[decision]`

Existing types live in `app/portfolio/domain/types.ts`. Add:

```ts
export type FieldColour = 'ultra' | 'verm' | 'gold' | 'bone' | 'green' | 'lilac'
export type MarkId = 'wave' | 'switch' | 'ring'
export type DemoId = 'waveboard' | 'kbui' | 'none'
export type GlyphId = 'email' | 'github' | 'linkedin' | 'resume'
export interface FieldSpec { colour: FieldColour; mark: MarkId; demo: DemoId }
```

`Project` and `Study` each gain `field?: FieldSpec`.

- A project is on the site when `listed !== false` **and** it has a `field`.
- A study is on the site when `status === 'shipped'` **and** it has a `field`.
- A side shows 2 to 6 entries. The Studies side exists only when 2 to 6 studies qualify; none is valid (side hidden), exactly one fails validation.
- The colours used on a side must be exactly the set in `ORDER[count]` (§3), each once.
- Launch content: `waveboard` → `{ colour: 'ultra', mark: 'wave', demo: 'waveboard' }`;
  `kbui` → `{ colour: 'verm', mark: 'switch', demo: 'kbui' }`; `gallery` → `listed: false`.
  No study gets a `field` at launch, so the Studies side is hidden. No content is deleted.
- Field text: name = `title`; one line = `summary` (project) or `question` (study); links = `links` (project) or none (study).
- Profile: one line = `profile.headline` (“Frontend engineer who makes complicated products simple.”).
  Bio = new `profile.bio: string[]`, one string per paragraph, any number of paragraphs. Launch text
  `[open]`: the five paragraphs in the specimen, ported from the current About page (“I grew up in
  Jamaica…”, “My favorite part of the job…” without the sentence about the book, “Outside work I build
  things…”, “I lean on AI…”, “Off the clock…”). Plain text; no links inside paragraphs at launch.
  `profile.experience` stays in the file and is not rendered.
- Contact links, in this order: Email (`mailto:` + `profile.email`, glyph `email`), GitHub (`github`),
  LinkedIn (`linkedin`), Résumé (`resume`).

## 3. Colour `[computed]`

Ink `#111114`. Bone `#F4F0E8`. Bone on ink 16.58 : 1.

| Field | Background | Mark | Text | Ink on bg | Mark on bg | Text on bg |
|---|---|---|---|---|---|---|
| ultra | `#1F2DCB` | bone | bone | 2.06 | 8.05 | 8.05 |
| verm | `#F24E2A` | bone | ink | 5.29 | 3.13 | 5.29 |
| gold | `#F8BE1E` | ultra | ink | 11.11 | 5.39 | 11.11 |
| bone | `#F4F0E8` | ultra | ink | 16.58 | 8.05 | 16.58 |
| green | `#0C7A56` | bone | bone | 3.53 | 4.70 | 4.70 |
| lilac | `#B195EE` | ultra | ink | 7.54 | 3.66 | 7.54 |

Thresholds: touching fields ≥ 2 : 1; ink on a field ≥ 2 : 1; mark ≥ 3 : 1; text ≥ 4.5 : 1. All pass.

Clockwise order by count, and the contrast of each touching pair:

| Count | Order | Seams |
|---|---|---|
| 2 | ultra, verm | 2.57, 2.57 |
| 3 | gold, verm, ultra | 2.10, 2.57, 5.39 |
| 4 | gold, verm, bone, ultra | 2.10, 3.13, 8.05, 5.39 |
| 5 | ultra, gold, green, bone, verm | 5.39, 3.15, 4.70, 3.13, 2.57 |
| 6 | ultra, gold, verm, bone, green, lilac | 5.39, 2.10, 3.13, 4.70, 2.14, 3.66 |

Colour pair `[open]`: the user saw Violet · Lime, Pink · Green and Gold · Ultramarine and has not
switched. Default and the only palette this spec covers: the table above.

## 4. Geometry `[specimen]`

Viewport `W × H`, centre `(cx, cy) = (W/2, H/2)`. Angles in radians, clockwise from +x (screen coordinates).

- `tall = W < 0.9·H || W < 720`.
- Disc radius `r = tall ? min(0.65·W, 0.36·H) : min(0.41·H, 0.30·W)`.
- First cut `a0 = tall ? π : π/2`. With two fields: left then right on wide screens, top then bottom on tall ones.
- Peek: field `i` has a peek value `p[i]` (target 0 at rest, 1 pointed at or focused, 1.5 while pressed; used clamped to 0–1.6).
  Seam `j` sits between field `j−1` and field `j` (indices mod `N`) at
  `a0 + fan·(j·2π/N + 0.09·(p[j−1] − p[j]))`. Field `i` spans seam `i` to seam `i+1`. The pointed field takes 0.09 rad from each neighbour.
- Field mid-angle `m = a0 + (i + ½)·2π/N` (not moved by peek), unit `u = (cos m, sin m)`, exit direction `d = −u`.
- Exit distance `= edge + 0.62·r`, where `edge` is the distance from the centre to the viewport
  edge along `d`. The disc then shows 0.38·r of itself.
- Roll turn `= distance / r`, signed by the larger component of `d`.
- Lean target `= d · 0.07·r · (peek target)`.
- Mark, with `q = min(p, 1.2)`: centred at `centre + u · (1.12 + 0.05·q)·r`, width `1.2·r·(1 + 0.05·q)`, aspect 520 : 380. It sits half behind the disc.
- Stage: centred at `centre − d · 0.19·r`; width `tall ? 0.86·W : min(0.58·W, 0.56·H·1.6)`; demo window aspect 8 : 5.
- Back arrow: at `disc centre − d · 0.8·r`, pointing along `−d` (glyph drawn pointing left, rotated by the angle of `d`).
- Field path: polygon fan from the centre, radius `W + H`, steps ≤ π/8; a half-span ≥ π − 0.002 is the full rectangle.

Link moons:
- Diameter `D = clamp(44, 0.15·r, 54)` px; gap `0.26·D`.
- They sit on an arc of radius `rim` around the disc centre. A position is an arc length `x` from the
  lowest point, positive to the right: point `= (rim·sin(x/rim), rim·cos(x/rim))` from the centre.
- Link `k` is `D + e[k]·(label[k] + 0.52·D)` wide, where `e[k]` is its open value (clamped 0–1.08) and
  `label[k]` the measured width of its name. The row of four is centred on `x = 0`.
- A moon is an arc stroke of width `D` with round caps from `x0 + D/2` to `max(that + 0.01·D, x1 − D/2)`.
  Its icon sits at the first point, `0.5·D` across, turned by `−(x/rim)·clamp(e)` so it stands upright at rest and follows the rim when open. The name starts at `x0 + 0.94·D` and follows the arc.
- `rim = lerp(0.86·r, rimOpen, about)`.

Bio room. Three sizes are measured in the page: `rest` (height of the side switch, name and line),
`full` (natural height of the bio), `faceW` (width of the text block, `min(1.64·r, W − 32)`).
- `rimMax = H/2 − D/2 − 28`; `most = max(90, 2·(0.92·rimMax − D/2 − 14) − rest)`.
- `bioHeight = min(full, most)`; the bio scrolls when `full > most + 1`.
- `block = rest + bioHeight`; `rimOpen = min(rimMax, max(0.86·r, (block/2 + D/2 + 16) / 0.92))`.
- `grow = max(1.1, (hypot(faceW/2, block/2) + 30) / r, (rimOpen + D/2 + 16) / r)`. Plate scale `= 1 + about·(grow − 1)`.
The text block stays centred on the disc centre, so the name rises as the bio opens.

## 5. Type `[specimen]`, face `[open]`

One sans family. Default `[open]`: Inter variable via `@fontsource-variable/inter` (OFL), replacing
Cinzel and EB Garamond.

| Text | Size | Weight | Tracking |
|---|---|---|---|
| Name | `min(0.21·r, 11.5vw)` | 650 | −0.035em |
| One line | `clamp(15px, 0.064·r, 22px)`, bone at 82%, centred, max 26em | 400 | 0 |
| Bio | `clamp(15px, 0.054·r, 18px)`, line-height 1.5, bone at 92%, left-aligned, max 31em, 0.8em between paragraphs | 400 | 0 |
| Link name (inside an open moon) | `clamp(15px, 0.056·r, 19px)`, ink | 650 | 0.005em |
| Side switch | 13px | 650 | 0 |
| Stage name | `clamp(26px, 3.2vw, 40px)`, with the small icon before it | 650 | −0.03em |
| Stage line, links | `clamp(15px, 1.4vw, 18px)` | 400 | 0 |

## 6. Motion `[specimen]`

One integrator for everything: `v += (−k·(x − target) − c·v)·dt; x += v·dt`, steps of at most
1/120 s over real elapsed time, catch-up capped at 1.5 s per tick. A value rests when
`|v| < 0.002` and `|x − target| < 0.002`, and is then set exactly to its target. Each tick is
scheduled with both `requestAnimationFrame` and a 60 ms timer; whichever fires first runs it.
(Without the timer the page stays black when frames stall. This happened in the specimen.) With
`prefers-reduced-motion: reduce`, values snap to their targets and nothing plays unprompted.

| Value | k | c | Range | Meaning |
|---|---|---|---|---|
| fan | 42 | 13 | 0 → 1 | colour swept round the centre |
| open[i] | 70 | 13 | 0 ↔ 1 | field i opened, disc rolled off |
| peek[i] | 90 | 17 | 0 ↔ 1, 1.5 pressed | field i pointed at |
| wink[i] | 60 | 12 | 0 ↔ 1 | field i's icon playing by itself |
| link[k] | 90 | 17 | 0 ↔ 1 | link k open, showing its name |
| leanX, leanY | 90 | 17 | px | disc giving way to the pointed field |
| about | 60 | 15.5 | 0 ↔ 1 | bio open |

`clamp` below means clamp to 0–1. `open` is the largest clamped `open[i]`.

| Derived | Formula |
|---|---|
| Field i | spans its two seams (§4); half-span lerps to π by `clamp(open[i])` |
| Disc position | centre + lean + Σ `open[i]` · exit vector i |
| Disc turn | `leanX / r` + Σ `open[i]` · roll turn i |
| Mark i pose | `max(min(peek[i], 1), clamp(wink[i]))`; opacity `clamp(1.6·fan − 0.6) · (1 − open)` |
| Disc words and link moons opacity | `clamp(2·fan − 1) · (1 − clamp(2.5·open))` |
| Plate scale, rim radius | §4, by `clamp(about)` |
| Bio | height `clamp(about) · bioHeight`; opacity `clamp((about − 0.35) / 0.65)` |
| Link k | width and position §4; ring opacity `lerp(0.5, 1, clamp(2·e))`; fill `clamp(2.2·e)` (bone); icon pose `e`; icon turns ink above `e = 0.3`; name opacity `clamp((e − 0.5) / 0.45)` |
| Stage i opacity | `clamp(open[i])`; demo window clip `circle(open[i] · 76%)` |
| Back arrow opacity | `open` |

| Move | Trigger | What happens |
|---|---|---|
| Fan | page load, and after a flip | `fan` 0 → 1 |
| Peek | pointer or focus on a field, nothing open | that field's `peek` → 1 (1.5 while pressed), others → 0; the disc leans away; cleared on leave |
| Wink | every 4.2 s while nothing is open, pointed at or focused, and the tab is visible | the next item in the list (fields, then links) plays once: a field's `wink` → 1 for 900 ms; a link's `link` → 1 for 1300 ms |
| Roll call | once, 1250 ms after load, 430 ms apart | each link opens for 620 ms in order, so the four names are seen once |
| Roll | field activated; back, disc click, Escape, browser Back | `open[i]` target 1 or 0 |
| Moons | pointer or focus on a link | that link's `link` → 1, others → 0; it takes room, fills bone, plays its icon and shows its name |
| Breathe | + after the line, or the line itself; ×, disc click, Escape, browser Back | `about` target 1 or 0; the + turns 135° into × |
| Flip | side switch | coin `scaleX` 1 → 0 → 1 over 560 ms `cubic-bezier(.5, 0, .5, 1)`; swap side at 280 ms; `fan` restarts at 0 |

Not in scope: dragging or throwing the disc.

## 7. Routes and state `[decision]`

The URL is the only source of state. Every change of place is a router navigation, so Back works.

| Path | Place |
|---|---|
| `/` | home, Work side |
| `/work/:slug` | that project open, on its first phase (§15) |
| `/work/:slug/:phase` | that project open on `watch`, `look` or `read`; 404 when the project lacks that phase or it is the first |
| `/studies` | home, Studies side (404 when the side does not exist) |
| `/studies/:slug` | that study open |
| `/about` | bio open |
| anything else, and unknown or hidden slugs | 404 page, status 404 |

`/work` redirects to `/` (302, `public/_redirects`), as does `/work/gallery`. The existing
`/work/bezl` redirects stay. Each path above is prerendered to its own HTML file by the existing
`scripts/prerender.ts`; `sitePaths` changes to emit this table. Page `<title>` and description
come from `app/site/meta.ts`: home `Khallil Bailey`, project `<title> · Khallil Bailey`, about `About · Khallil Bailey`.

## 8. Interaction and accessibility `[decision]`

- Fields are SVG `<a href>` elements with `aria-label="Open <name>"`. Focus ring: 6 px bone dashed stroke.
- Tab order at home: side switch (if shown), the bio toggle, the bio (only when open and scrolling), the four links, fields in clockwise order.
- Opening a field moves focus to the back button. Closing returns focus to that field.
- While a field is open, the disc words, the links and the other fields are `inert`. The whole visible disc is also a back target.
- Links are `<a href>` with `aria-label` (Email, GitHub, LinkedIn, Résumé); the drawn name is `aria-hidden`.
  Focus opens a link exactly as pointing does; the filled moon with its name is the focus indicator.
- The bio is a disclosure, not a dialog. The toggle is a link to `/about` (or back to the side's home when open) with
  `aria-expanded`, `aria-controls` and the label “More about me” / “Less about me”. Clicking the line does the same.
  The bio is a `role="region"` labelled “About me”, `inert` when closed, and takes `tabindex="0"` only when it scrolls.
  Focus does not move when it opens. Nothing behind it is made inert: fields and links stay usable, and opening a field closes the bio.
- The side switch is two links in a labelled group, the current one marked `aria-current="page"`.
- Escape: closes the open field, else closes the bio. A click on the disc does the same.
- Hit targets ≥ 44 px (moons are 44–54 px; their hit stroke is `D + 8`). No hover-only information for assistive technology.
- Reduced motion: no fan, roll, breathe or flip animation, no wink and no roll call; end states only. A link still opens on hover and focus, without animating.
- Phone: same content and order; the disc is wider than the screen (`0.65·W` radius); fields stack top to bottom; an open bio fills most of the screen.

## 9. Without JavaScript, and before hydration `[decision]`

The prerendered HTML must be a complete, correct end state:
- Home: the fields are in the HTML as the same SVG links, drawn statically in a unit view box
  (`viewBox="-1 -1 2 2"`, `preserveAspectRatio="xMidYMid slice"`, sector radius 3) for the wide
  layout. On tall screens CSS rotates the group a quarter turn
  (`@media (max-aspect-ratio: 9/10), (max-width: 719px)`), which is the same as `a0 = π`.
  The disc is a CSS circle with `--r` set by the same media query (`min(41vh, 30vw)` wide,
  `min(65vw, 36vh)` tall). Name and line are real HTML. The four link moons are in the HTML as SVG
  links in the same unit view box sized to the disc (rim 0.86, `D` 0.15, closed, icons at their first pose),
  each with an `aria-label` and a `<title>`. Field marks are omitted until hydration.
- A project or study path: the page background is the field colour; the stage (name, line,
  links, the demo's server render) is in normal flow with a plain “Back” link to `/`. Fields and disc are not drawn.
- `/about`: ink background; name, line and every bio paragraph in normal flow, then the four links
  as a plain text row, then a “Back” link. Fields and disc are not drawn.
After hydration the script sets `--r` and the view boxes in pixels, measures the bio and the link
names, and takes over drawing. On a direct load of `/about` it snaps to the open state without animating.

## 10. Demos `[open]` default: live

`DemoId` picks a component rendered inside the 8 : 5 window on a bone ground with ink lines and the field colour as accent.
- `waveboard`: five tasks in three waves (Tokens, Type → Controls needs Tokens; Board needs Tokens and Type → Ship needs Controls and Board).
  Press a ready task to finish it; newly unblocked tasks become ready. Press a blocked task: it and
  the tasks blocking it are named in a status line. Reset appears after the first finish.
- `kbui`: real `@kb.ui/react` `Switch`, `RadioGroup` and `NumberField` that change the window's
  own dark mode, accent and corner radius. Nothing outside the window changes.
- `none`: the field's mark, large, centred.
If the user chooses recordings instead, only these components change.

## 11. The book (Tome) `[decision]`, method `[open]`

The 3D book must survive as code for another project. Default method:
1. Tag the last commit that ships it: annotated tag `tome-v1` on the base commit. That tag is the working, runnable book.
2. In the cutover, move its source to `archive/tome/` with a README that lists what it needs:
   `app/tome/*`, `app/site/components/TomeStage.tsx`, `app/site/components/ViewToggle.tsx`,
   `app/site/home-view.ts`, `app/styles/tome.css`, `app/site/tome.test.tsx`, `docs/the-tome.md`,
   the `TomeHooks` seam from `app/site/site.ts`, `three@0.128.0`, `@fontsource/cinzel@5`,
   `@fontsource/eb-garamond@5`, and the `mountTome` contract in `app/tome/engine.d.ts`.
3. `archive/` is excluded from TypeScript, ESLint, Vitest and the build. It is source kept for lifting, not maintained code.
Alternative the user may prefer: a new repository holding the book. That needs the user to create or approve the repository.

## 12. What leaves the site

Preserved by tag `tome-v1` and git history; nothing below is deleted before the cutover PR merges.

| Leaves | Where |
|---|---|
| Pages | `app/site/pages/{Home,WorkIndex,ProjectPage,Studies,About}.tsx`, `Layout.tsx` |
| Record and progress UI | `Activity`, `Brief`, `BuildLog`, `FullRecord`, `Journey`, `StatusChip`, `ProjectMedia`, `ContactLinks`, `anchor.ts` and their tests |
| Styles | `app/styles/site.css`, `tome.css`; `tokens.css` replaced |
| Progress pipeline `[open]` default: remove | `app/portfolio/progress/*`, `app/portfolio/domain/{progress,progress-change,activity}*`, `scripts/progress-*`, `app/site/progress-data.ts`, `build-data/`, `schema/`, `.github/workflows/progress-check.yml`, the `progress` build step, the CI “Check the live ledger” step |
| Dependencies | `three`, `@fontsource/cinzel`, `@fontsource/eb-garamond`, the three `@kb.ui/css` component imports no longer used |

Stays: `app/portfolio/content/*` (all entries), `catalog.ts`, `validate.ts`, `dates.ts`, `status.ts`,
`text.ts`, the prerender and build scripts, `meta.ts`, `public/` files, CI and deploy.

## 13. Known gaps to close during the build

Not verified on the specimen: Safari, Firefox, real touch, screen reader, a real Tab-key pass,
reduced motion, real wheel and touch scrolling of a long bio, a phone held sideways, a one-paragraph bio,
five and six fields and the Studies side in draft 9, more than six entries on a side (not designed; validation rejects it).
Known limits, accepted: with touch and reduced motion together the link names are never drawn
(screen readers still get them); a direct load of `/about` may show the plain layout for a moment before hydration.
The GitHub icon is a branch, not the Octocat `[open]`.
The share image `public/og.png` shows the book and must be re-captured; its alt text in `meta.ts` must change.

## 14. Icons `[specimen]`

One rule for every picture on the site.
- An icon is a short list of parts on a grid, in one colour (`currentColor`), with one stroke weight.
- Each part has two poses, `a` (before) and `b` (the thing working), holding the same attributes. `f` is fill opacity, so an outline (0) can become solid (1) without changing size. A part with no `b` value for an attribute keeps its `a` value.
- Pose `q` from 0 to 1 moves every part from `a` to `b`. Part `k` of `n` runs a beat behind: its own progress is `clamp(q·(1 + 0.125·(n − 1)) − 0.125·k)`. At `q = 1` every part is exactly on `b`.
- Sizes (width, height, r, rx) never go below 0.

Project marks: grid 520 × 380, weight 28, square joins, rectangles and circles only, three parts at most.
Shown large on the field (plays on Peek and Wink) and small, at pose 1, before the project's name on its stage.

| Mark | Part | a | b |
|---|---|---|---|
| wave | rect | x 14, y 14, width 272, height 72, f 1 | x 124 |
| | rect | x 124, y 154, width 272, height 72, f 1 | |
| | rect | x 234, y 294, width 272, height 72, f 0 | x 124, f 1 |
| switch | rect | x 14, y 74, width 492, height 232, rx 116, f 0 | |
| | circle | cx 130, cy 190, r 62, f 0 | cx 390, f 1 |
| ring | circle | cx 260, cy 190, r 150, f 0 | r 124, f 1 |

Meaning: wave = staggered with one blocked → lined up and ready; switch = off → on; ring = placeholder.

Link glyphs: grid 24 × 24, weight 2.25, round caps and joins, lines and one fixed path allowed, five parts at most.
Shown in a moon at `0.5·D`; pose follows the link's open value.

| Glyph | Part | a | b |
|---|---|---|---|
| email | rect | x 2.5, y 6, width 19, height 13.5, rx 2.5, f 0 | y 8.5, height 12 |
| | line | x1 3.4, y1 7.6, x2 12, y2 13.6 | y1 9, y2 1.4 |
| | line | x1 20.6, y1 7.6, x2 12, y2 13.6 | y1 9, y2 1.4 |
| github | line | x1 7, y1 7.8, x2 7, y2 16.2 | |
| | path `M17 10.8c0 4.2-10 1.6-10 5.4` | | |
| | circle | cx 7, cy 5, r 2.7, f 0 | f 1 |
| | circle | cx 17, cy 8, r 2.7, f 0 | f 1 |
| | circle | cx 7, cy 19, r 2.7, f 0 | f 1 |
| linkedin | line | x1 5.4, y1 10.4, x2 5.4, y2 19 | |
| | path `M11 19v-8.6m0 4c0-5.4 8-5.4 8 0V19` | | |
| | circle | cx 5.4, cy 5.6, r 1.1, f 1 | cy 3 |
| resume | rect | x 5, y 2.5, width 14, height 19, rx 2.5, f 0 | |
| | line | x1 8.6, y1 8, x2 15.4, y2 8 | |
| | line | x1 8.6, y1 12, x2 12, y2 12 | x2 15.4 |
| | line | x1 8.6, y1 16, x2 9.6, y2 16 | x2 15.4 |

Phase glyphs (§15): same grid, weight and limits as link glyphs. Shown in an orbiting moon at `0.5·D`.

| Glyph | Part | a | b |
|---|---|---|---|
| try | circle | cx 12, cy 12, r 8.5, f 0 | r 6.6 |
| | circle | cx 12, cy 12, r 2.2, f 1 | r 3.5 |
| watch | line | x1 8.5, y1 6.5, x2 8.5, y2 17.5 | |
| | line | x1 8.5, y1 6.5, x2 17.5, y2 12 | x1 15.5, x2 15.5, y2 17.5 |
| | line | x1 8.5, y1 17.5, x2 17.5, y2 12 | x1 15.5, x2 15.5, y2 6.5 |
| look | rect | x 4, y 6, width 16, height 12, rx 2.5, f 0 | x 2.5, y 8.5 |
| | rect | x 4, y 6, width 16, height 12, rx 2.5, f 0 | x 5.5, y 3.5 |
| read | line | x1 4.5, y1 7, x2 19.5, y2 7 | |
| | line | x1 4.5, y1 12, x2 13, y2 12 | x2 19.5 |
| | line | x1 4.5, y1 17, x2 8, y2 17 | x2 19.5 |

Meaning: try = a target → pressed; watch = play → pause; look = one shot → a stack; read = a note → written out.

Adding a project means adding a mark by this rule; adding a link or a phase means adding a glyph by this rule.

## 15. Phases `[specimen]` unless tagged

A project has phases, as the moon does: the same body, shown one face at a time. The stage keeps
its one window. The window shows one phase; small moons in orbit beside the disc switch it.
This is how depth (video, screenshots, a write-up) enters without a second screen or a scrolling page.

### 15.1 Which phases a project has `[decision]`

Fixed order: `try`, `watch`, `look`, `read`. A phase exists only when its content does.

| Phase | Name shown | Exists when | Window shows |
|---|---|---|---|
| `try` | Try | `field.demo` is not `none`, or the project has no other phase | the live demo (§10), unchanged; with `none`, the mark stands in |
| `watch` | Watch | `media` has an entry of kind `video` (the first is used) | that video |
| `look` | Look | `media` has entries of kind `image` | those shots, one at a time |
| `read` | Read | `brief` has at least one section | `about`, then each `brief` section, then `role · stack` |

The first phase a project has is its default and has no path of its own. A project with exactly one
phase shows no moons and has no phase paths; it looks exactly as it does today. Studies keep one phase
until someone designs theirs. Today: Waveboard has try, watch, read; kbui has try, look, read.

### 15.2 Content `[decision]`

`Media` of kind `video` gains `poster: string` (required) and `mp4?: string`; `src` is the WebM.
Validation fails a video without a poster, and a second video on one project. Nothing else is new:
Read is built from fields the catalog already holds.
Waveboard's video comes from `~/proj/waveboard-docs/portfolio/waveboard/` (`walkthrough.webm`, 110 s,
1600 × 900, about 11 MB, music, captions drawn into the picture `[computed]`; `board.png` is its still).
Copy both into `public/media/` as `waveboard-walkthrough.webm` and `waveboard-board.png`. The source is
still being revised, so re-copy before release. An MP4 copy for Safari on older iPhones needs `ffmpeg`,
which was not installed when this was written `[open]`; ship WebM alone if it still is not, and say so in the PR.

### 15.3 Moons in orbit

Shown only while a project with two or more phases is open. One moon per phase.
- Orbit radius `ρ = r + D/2 + 12` about the disc's centre (`D` as in §4, the link moon size). Neighbours are `1.26·D` apart along the orbit.
- The row is centred on the line from the disc's centre toward the screen centre. Phases run top to
  bottom when the disc left sideways (`|dx| ≥ |dy|`), left to right when it left up or down.
- While the project opens, the row swings in along the orbit: every moon is `0.9·(1 − open)` rad behind its place. Opacity `clamp(1.6·open − 0.6)`.
- A moon is a ring (radius `D/2 − 1`, stroke 1.75, opacity 0.55 → 1) in the field's text colour. Lit amount `e`
  (spring `moon[k]`): a disc of radius `D/2·(0.55 + 0.45·e)` at opacity `e` fills it, and past `e = 0.5` the glyph takes the field colour.
  Lit means: it is the current phase, or it is pointed at or focused.
- One name is drawn, for the moon pointed at, else the current phase. Beside a sideways disc it sits one
  place before the first moon (`0.92` of a step), centred. Over or under a disc it sits left of the first moon
  by `D/2 + 12`, right-aligned. When the name changes it fades in from 0 (spring `label`). Same type as link names.
- The glyph's pose follows `e`, except Watch: its pose follows whether the video is playing.
- Roll call: 640 ms after a project opens, each moon lights and names itself for 330 ms in order, then the current phase holds. Skipped if a moon is pointed at, and under reduced motion.
- Reference numbers `[computed]` at 1024 × 768 with Waveboard open (three phases): moon centres (877, 326), (872, 384), (877, 442).

Moons sit outside the disc, on the field, because only a slice of the disc is on screen and the back arrow owns it.

### 15.4 Changing phase

The new phase is revealed by a circle centred on the pressed moon, so the edge crossing the window is an arc.
- In window coordinates the moon is at `(ox, oy)`. `r0` is its distance to the nearest point of the window, `r1` to the farthest corner.
- Spring `wipe[i]` jumps to 0 and runs to 1; the new layer is clipped to `circle(r0 + (r1 − r0)·wipe)` and drawn over the old one.
  At `wipe ≥ 0.999` the clip is removed and the old layer hidden. Layers that are not current are `inert`.
- On a direct load of a phase path nothing is wiped; the phase is simply shown.
- The window is 8 : 5 with corner radius `22/800` of its width. On a tall screen only, Read lets it grow (spring `grow[i]`):
  extra height `max(0, 2·min(toMoons, toEdge) − below − base)`, where `base` is the 8 : 5 height, `below` the height of the
  name and line under the window, `toMoons = |discY − stageY| − (r + D + 12) − 18` and `toEdge` is the stage centre's distance to the far screen edge less 12.

| Value | k | c | Range | Meaning |
|---|---|---|---|---|
| wipe[i] | 70 | 14 | 0 → 1 | new phase revealed in project i |
| grow[i] | 60 | 15.5 | 0 ↔ 1 | window i grown for Read on a tall screen |
| moon[k] | 90 | 17 | 0 ↔ 1 | moon k lit |
| label | 120 | 20 | 0 → 1 | the phase name faded in |
| play | 90 | 17 | 0 ↔ 1 | the video is playing |

### 15.5 What each phase shows

- **Try**: §10, unchanged.
- **Watch**: ink ground; the video fitted whole (`object-fit: contain`; 16 : 9 in 8 : 5 leaves thin ink bars). `preload="none"` and the poster:
  no video bytes are requested until play. Never autoplays. A bone disc `clamp(56px, 12%, 84px)` wide with an ink triangle sits on the centre;
  pressing it starts playback, turns on the browser's own controls and removes the disc. Leaving the phase, closing the project or navigating away pauses it.
  Pressing the Watch moon while on Watch toggles play and pause. No caption track for Waveboard: its captions are in the picture.
- **Look**: ink ground; one shot fitted whole above a 44 px strip holding its caption (left) and one dot per shot (right, current one filled).
  The left half of the picture is a Previous button and the right half a Next button; both wrap. Shots cross-fade in 0.3 s. Images load lazily.
- **Read**: bone ground, ink text, scrolling inside the window. `about` is the lead (1.18 em, line height 1.38, weight 500). Each `brief` section is a
  heading (weight 650, same size as body) and its paragraphs. Last, above a 1.5 px rule: `role · stack joined by ", "`. Where the text runs on, its last 44 px fade; the panel stays solid.

### 15.6 Routes, interaction, accessibility `[decision]`

- Paths: §7. A phase change is a router navigation with `replace`, so the address always names the phase (a reload or a shared link lands on it)
  and the browser's Back leaves the project in one step. Title and description do not change with the phase.
- The moons are `<a href>` links in a `<nav aria-label="<name> views">`, each labelled with the phase name, the current one `aria-current="page"`.
  The drawn name is `aria-hidden`. Focus lights a moon exactly as pointing does. Hit radius `D/2 + 4`.
- Tab order in an open project: back, the moons in order, then the window's content, the project's links. Focus stays on the moon after a phase change.
- Read is a `role="region"` labelled “About <name>”; it takes `tabindex="0"` only when it scrolls. Look's buttons are labelled “Previous shot” and “Next shot”.
  The video carries its `alt` as `aria-label`; the play disc is a button labelled “Play the <name> walkthrough”.
- Escape and the disc still close the project.
- Reduced motion: no swing, wipe, grow or roll call; end states only. The video is unaffected, because it only plays when pressed.
- Phone: the moons run in a row over or under the disc with the name to their left; Read grows the window.

### 15.7 Without JavaScript, and before hydration `[decision]`

Each phase path is prerendered. With JavaScript off, the stage is in normal flow as in §9 with that phase's content: the video with the browser's
controls, the shots stacked with their captions, or the write-up in full. A plain text row links the project's phases, then “Back”.
With JavaScript on but not yet running, the page holds the field colour exactly as a project path does today.

### 15.8 Not verified on the specimen

Motion watched only as frozen frames and end states. Keyboard and screen-reader use of the moons. Safari, Firefox, real touch, reduced motion.
Three or more projects, where the disc leaves at an angle and the sideways/up-down rule is approximate. A screen narrower than 800 px in the wide layout,
where the phase name may come close to the window. A blind visitor gets no account of the Waveboard video beyond its `alt` and the Read write-up `[open]`.
