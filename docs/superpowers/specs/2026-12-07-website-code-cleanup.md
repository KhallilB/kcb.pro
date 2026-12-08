# Make kcb.pro easier to change

**Cleanup specification · 7 December 2026 · Based on `main` at `4b0dc81`**

The current change covers delivery slices 1, 2 and 6 below, including removal of the two unused local demos. An author can add a project with existing marks and views through catalog data. When the home artwork changes, the author also updates the share image, its description and affected launch expectations. Project route resolution, prerendering and the game launcher need no new branch.

CI must exercise the same build it uploads. Broader catalog, component, motion and game refactors stay deferred until work in those areas provides a reason to change them.

## The behavior to protect

Running the catalog and route functions on the base commit produced eight canonical paths. The complete catalog passed validation. The view-aware formatter `phasePath` reproduced all six project-view URLs. The general formatter `pathOf` dropped the view suffix. These are application checks on the source, independent of a deployed Pages environment. [Field and route rules](../../../app/eclipse/fields.ts) · [Project content](../../../app/portfolio/content/projects.ts)

| Visitor intent | Contract |
| --- | --- |
| Visit home or the bio | `/` and `/about` have meaningful HTML before React starts. Contact destinations, accessible names, résumé URL and the way back stay usable. |
| Open Waveboard | `/work/waveboard` opens Watch. Look and Read have `/look` and `/read` suffixes. The legacy `/work/waveboard/watch` URL redirects to the base URL at the hosting layer. |
| Open kbui | `/work/kbui` opens Try with the live playground. Look and Read have their own URLs. Keep the iframe instance after the first visit when switching views in the same mounted panel. |
| Change view or leave | View links replace the history entry so browser Back leaves the project. Preserve Escape, focus restoration, inactive content being inert, muted video and reduced-motion behavior. |
| Follow an old or unknown link | Keep the exact destinations and 302s in `public/_redirects`, including slash variants. Unsupported views and unknown URLs return the site’s 404. Studies become routable only with eligible content. |
| Share a page | Preserve prerendered title, description, Open Graph values and escaping. Project views share project-level text and retain their own share URLs. |

Use the existing [browser scenarios](../../../tests/e2e/smoke.spec.ts), [server-rendering checks](../../../app/site/render.integration.test.tsx), [metadata cases](../../../app/site/meta.test.ts) and [redirect file](../../../public/_redirects) to distinguish React navigation, generated HTML and HTTP behavior.

## 1. Give navigation one vocabulary

**Problem.** At the base commit, `fields.ts` selected entries, built fields and resolved paths. Its `pathOf(place)` accepted `phase` but ignored it. A caller formatting the parsed `/work/waveboard/read` with that function got `/work/waveboard`. View links already used the phase-aware helper correctly. [Field construction](../../../app/eclipse/fields.ts) · [Route helpers](../../../app/eclipse/routes.ts) · [View links](../../../app/site/eclipse/ProjectViewNav.tsx)

**Change.** Keep field selection in `fields.ts`. Put parsing, canonical URL formatting and public-path enumeration together in `app/eclipse/routes.ts`. Give the simple builders inputs that express exactly what they use. A parser can consume the existing field projection. Field construction must not import a route module that imports field construction back. Keep small base-path builders dependency-free if both need them.

| Current expression | Proposed name | Meaning |
| --- | --- | --- |
| `placeOf(pathname, catalog)` | `resolveSiteRoute(pathname, catalog)` | Resolve a valid route or return the existing missing-route result. |
| `pathOf({ side, open: null, ... })` | `sideHomePath(side)` | Link to Work or Studies. |
| `pathOf({ side, open: slug, ... })` | `fieldBasePath(side, slug)` | Link to the field’s default view. |
| `phasePath(field, phase)` | `fieldViewPath(field, view)` | Format the selected view for a project or study. Its first view uses the bare field URL. |
| `sitePaths(catalog)` | `listPublicPaths(catalog)` | Enumerate canonical pages for prerendering. |

Model the resolved result as home, bio or field detail so callers can narrow it before accessing a slug or view. A field detail carries its selected view. Keep `try`, `watch`, `look` and `read` as URL values. Pass the same catalog to route resolution and metadata generation. The browser and server render metadata from the catalog used by their route tree. Keep the production default and exercise the injected-catalog path. [Site provider](../../../app/site/site-context.tsx) · [Page metadata](../../../app/site/meta.ts) · [Server entry](../../../app/entry-server.tsx)

**Done when** the eight paths above resolve to the same content, every emitted field view round-trips, and a fixture with published studies produces matching navigation, metadata and paths. Keep unsupported suffixes missing at the application level and verify legacy redirects through the built-site preview. Start with the [existing field cases](../../../app/eclipse/fields.test.ts).

## 2. Make authoring rules explicit

**Current authoring contract.** Work requires two to six listed fields. Studies allows zero, or two to six shipped fields. A single eligible study fails validation. Each count requires every colour in the corresponding palette exactly once. Adding a gold field to the current home changes the clockwise order to gold, vermilion (kbui), ultramarine (Waveboard). [Palette](../../../app/eclipse/palette.ts) · [Validator cases](../../../app/portfolio/domain/validate.test.ts)

The share image is a screenshot of the home artwork. Recapture `public/og.png` with `bun scripts/capture-og.ts` against the local preview and edit `SHARE_ALT` to describe the result. Check any colour-specific README copy as part of publication. The hidden game belongs to the `waveboard` slug. A new project uses ordinary field behavior. [Capture script](../../../scripts/capture-og.ts) · [Share metadata](../../../app/site/meta.ts) · [Launcher](../../../app/site/eclipse/FieldPanel.tsx)

**Demo decision for this change.** Remove both local demos. On the base commit Waveboard had no Try view and kbui’s Try always selected the external playground. The local controls supplied the only runtime imports of the kbui packages. Remove the task-board simulation and its tests, local controls, demo IDs and registration, both dependencies, their version check, and the kbui-only Renovate rules, workflow and tests. Keep the public kbui package link, iframe state, mark fallback, Waveboard video and separate hidden game. An embedded playground now enables Try directly. [View selection](../../../app/eclipse/phases.ts) · [Panel tests](../../../app/site/eclipse/FieldPanel.test.tsx) · [Package manifest](../../../package.json)

**Deferred catalog work (delivery slice 3).** The complete catalog includes hidden entries. The listed catalog filters unlisted projects and retains studies at different statuses. If changing these exports, use `fullCatalog` and `listedCatalog` and continue validating all records before prerendering.

- **Media.** Make image and video separate variants of `Media`, discriminated by the existing `kind`. Keep dimensions, source and alt text common. Require a poster for video and keep its optional MP4 source. Type the Watch and Look props to accept their own variants. Preserve validation of hand-edited records, image order, captions and asset paths. [Content types](../../../app/portfolio/domain/types.ts) · [Watch](../../../app/site/eclipse/phases/Watch.tsx) · [Look](../../../app/site/eclipse/phases/Look.tsx)
- **Legacy code.** A reference search found `nowBuilding`, `featured` and `workIndex` used only by tests outside their definitions in active code. `findProject` had no active caller. Check each against current authoring rules before deletion. Replace an obsolete assertion only after identifying which publishing rule still matters. Preserve hidden records and their validation, including study references, regardless of which selectors retire. Keep the historical book under its existing archive and tag. [Catalog helpers](../../../app/portfolio/domain/catalog.ts) · [Content expectations](../../../app/portfolio/content/content.test.ts) · [Archive](../../../archive/tome/README.md)

**Done when** a fixture can add a third field with an existing mark, publish two eligible studies and add an image to a project. Assert field order, available views and canonical paths. A hidden project stays absent from public routes and still fails validation if its content is invalid. Reuse the [catalog fixtures](../../../app/portfolio/domain/fixtures.ts) and [validator cases](../../../app/portfolio/domain/validate.test.ts).

## 3. Name components by what visitors use (deferred)

Keep Eclipse, Disc and Field where code describes the artwork. Use task names for interactive components. Rename files, exports, imports and colocated tests in the same change. Keep stable DOM hooks while renaming TypeScript symbols. React, CSS, animation and browser tests all consume those hooks.

| Current | Proposed | Responsibility |
| --- | --- | --- |
| `Moons` | `ContactLinks` | Email, GitHub, LinkedIn and résumé around the home disc. |
| `Orbit` | `ProjectViewNav` | Switch between available views and control playback on Watch. |
| `Stage` | `FieldPanel` | Show one project or study, its active view, title and links. |
| `live`, `shown`, `[link, light]` in `Scene` | `isHydrated`, `displayedSide`, `[activeContactIndex, setActiveContactIndex]` | Distinguish hydration, the animated side on screen and the selected contact. |
| `Targets.deal`, `Targets.open` | `displayedSide`, `openFieldIndex` | Side currently painted and index of its open field. |
| `Targets.link` | `activeContactIndex` | Contact link pointed to or focused on the disc. |
| `Targets.moon` | `pointedViewIndex` | View tab under the pointer or keyboard focus in Orbit. Separate from contact links and the view selected by the URL. |
| `Targets.phase` | `selectedViewIndex` | Index of the route’s selected view in the open field. |
| `Targets.peek`, `Targets.press` | `previewFieldIndex`, `isFieldPressed` | Home field receiving hover or focus, and whether the field is in its pointer-down state. |
| `Targets.about`, `Targets.playing` | `isBioOpen`, `isWatchPlaying` | Bio route state and playback of the selected Watch view. |

Keep the router in charge of the requested side and view. The displayed side can lag while the disc flips. Keep the field panel mounted across view changes so returning to the playground preserves its state. Keep the Waveboard launcher and its focus-return behavior together if extracting it from the panel. Introduce a hook only for a lifecycle that has its own setup and cleanup. [Scene](../../../app/site/eclipse/Eclipse.tsx) · [Contact controls](../../../app/site/eclipse/ContactLinks.tsx) · [Stage tests](../../../app/site/eclipse/FieldPanel.test.tsx)

**Done when** the old component names have no active imports, navigating by pointer and keyboard reaches the same views, and opening or closing the game returns focus to the intended control. Check the first server render, hydrated state, rapid side changes in a Studies fixture, and the existing iframe identity assertion.

## 4. Separate motion calculations from browser work (deferred)

Keep the existing flow from geometry and spring state to a frame, then to SVG and CSS. It lets a maintainer change a curve without needing a browser. The harder part is tracing a transition across `useMotion` and `paint`. The hook owns animation frames, fallback timers, observers, font events and cleanup. The painter both measures content and applies frames. [Motion loop](../../../app/site/eclipse/useMotion.ts) · [Frame calculation](../../../app/eclipse/frame.ts) · [DOM updates](../../../app/site/eclipse/paint.ts)

1. Move the existing measurement operation and its result type into a sibling module. Name the operation `measureScene`. It sets the stage width **before** reading its size. Keep that order and preserve font, gallery and resize remeasurement.
2. Give the existing paint entry point the name `paintScene`. Keep the part-specific paint functions and their write-if-changed helpers. Retain focus-safe SVG reordering and transitions that start from the pixels currently visible.
3. Keep one scheduling and teardown owner. The hook’s `tabsCalled` ref remembers field IDs across effect restarts while the scene stays mounted. On each field’s first eligible opening, show the other tabs’ labels in order. Keep each label visible until the next takes over. Reopening the field must not replay the sequence. Keep reduced motion, document visibility and pointed-tab checks. Watch playback permits the sequence. Cancel pending callbacks on transitions and teardown, and discard the remembered IDs when the scene unmounts. Separate pure target calculations as they become independently testable. Keep frame handles, timers, observers and listeners together so unmount or a side change releases them. Leave mathematical names such as `x`, `y` and `r` in local formulas. Spell out layout, frame and indices at module boundaries.
4. Group scene CSS by its existing components as those sections are touched. Keep first-paint rules loaded by the client entry and preserve cascade order. The game already has a local stylesheet. A stylesheet split is worthwhile only if the owner becomes easier to find and the computed layout is preserved. [Scene CSS](../../../app/styles/eclipse.css) · [Client entry](../../../app/main.tsx)

**Done when** the existing geometry, frame and paint expectations pass, repeated navigation leaves one active scheduler, and reduced motion lands on the target. Compare home, bio and project views at 320, 375 and 1280 CSS pixels before and after. Include the frame before hydration, a phase change during an unfinished transition, keyboard focus and a resized screenshot gallery. Record a browser trace on the same viewport and interaction if changing frame scheduling or DOM reads. A performance improvement needs a measurement.

## 5. Keep game rules, browser state and event counting separate (deferred)

`wave-runner.ts` and `wave-items.ts` own game rules. React owns controls and animation. `game-cookies.ts` handles both local scores and outbound counts. The server accepts a fixed event vocabulary used by the local preview as well. Split score persistence from event sending when moving the Waveboard UI together. Keep the wire contract in one small browser-independent module. There is one game today, so a game framework would add work to this change. [Game rules](../../../app/eclipse/wave-runner.ts) · [Game UI](../../../app/site/eclipse/WaveGame.tsx) · [Browser preferences](../../../app/site/eclipse/game-cookies.ts) · [Event endpoint](../../../server/game-events.ts)

**Done when** a new visitor can play without saved cookies or network counts, a scores-only preference keeps the best score locally, and an existing share preference sends only a supported event. Preserve cookie names and scope. Preserve `POST /api/game-events`, the origin and consent checks, the header name, the two stored labels and the `GAME_EVENTS` binding. Check 204 for an accepted event, 400 for an unsupported event, 403 for a disallowed origin or preference, 405 for the wrong method and 503 for a missing binding on an otherwise valid request. Other worker paths delegate to assets. Exercise the shared handler with a fake dataset and the browser with the [game scenarios](../../../tests/e2e/wave-game.spec.ts). [Worker tests](../../../scripts/game-events.test.ts) · [Worker route](../../../public/_routes.json)

## 6. Build once and test the artifact that ships

At the base commit, CI typechecked twice, selected the SSR integration test twice and rebuilt for Playwright after uploading the first build. [CI workflow](../../../.github/workflows/ci.yml) · [Build steps](../../../scripts/build.ts) · [Vitest config](../../../vitest.config.ts) · [Playwright config](../../../playwright.config.ts)

- Keep `bun run build` self-contained with application and worker typechecking, client and SSR bundles, full catalog validation, static pages and the event worker. Let that build own typechecking in CI. Keep the standalone typecheck command for focused development. Test-file typechecking is deferred. The current TypeScript project covers application and worker sources and excludes the test suites. Vitest and Playwright execute those tests. A future test typecheck needs an explicit project for their runtime globals and dependencies.
- Make unit and SSR integration selections disjoint. Compare discovered test names before and after. Keep a frozen Bun install. The removed demo-only tests and kbui-policy suite are intentional retirements.
- Give the aggregate gate a way to run Playwright against a freshly built `build/` using the preview server. Keep standalone `bun run test:e2e` usable from a clean checkout. Run `test:e2e:prebuilt` immediately after the gate’s build and unit/SSR suites. Start a fresh preview with existing-server reuse disabled. Upload the tested directory after the gate passes. Deploy the downloaded artifact with the existing main, same-repository preview and fork rules.
- Preserve `index.html`, path-shaped `.html` files, `404.html`, the redirect and worker-route files, `_worker.js` and public assets. Check the local references for project images, video, posters, résumé and share image against built files. Test a bad catalog and a missing HTML template marker at the prerender boundary. [Prerenderer](../../../scripts/prerender.ts) · [Preview server](../../../scripts/serve-build.ts)

**Done when** a clean aggregate run typechecks and builds once, executes each intended suite once, and serves that output for the browser suite. The deploy job consumes that run’s artifact. Record the commands and artifact identity in the implementation change. A faster gate is a secondary outcome to measure from comparable runs.

## Delivery and documentation

| Order | Independently reviewable change | Evidence to keep |
| --- | --- | --- |
| 1 · current | Correct the guides and document publication checks. | Eight canonical paths, fixed palettes and the share-image procedure match the source. |
| 2 · current | Separate route formatting from parsing and pass the catalog through SSR and browser metadata. | Every emitted field view round-trips. An injected study has the correct HTML, title and metadata. |
| Demo removal · current | Retire both unreachable renderers and their dependency tooling before catalog or CI cleanup. | Watch, the embedded playground, the Try mark fallback and the separate wave game retain coverage. |
| 6 · current | Build once, run disjoint unit and SSR suites, serve that output to Chromium and upload it after success. | Frozen install, test selection, built artifact and workflow conditions. |
| 3 · deferred | Tighten catalog and media types when the authoring model next changes. | Third-project and Studies fixtures, validation and caller evidence. |
| 4 · deferred | Revisit component names and the motion split with the next motion change. | Preserve the first-open tab sequence, focus, first paint and layout. Measure any performance claim. |
| 5 · deferred | Separate score persistence and event sending when changing the game. | Consent, local score and worker-response cases. |

Use pure tests for catalog, route and game rules. Use component tests for focus, active views and iframe identity. Use SSR tests for the initial markup and Playwright against built files for HTTP, browser history, real geometry and media behavior. When touching the broad smoke suite, group the affected cases by visitor task and replace review-round labels with the behavior they protect. Keep selectors based on roles and accessible names for interactions, with geometry selectors reserved for assertions about rendering.

Keep the [README](../../../README.md) as the starting point. Put author instructions in the [content guide](../../content.md), the route and motion ownership map in the [architecture guide](../../architecture.md), and artifact and binding details in the [deployment guide](../../deploying.md). Historical plans and the Tome archive describe earlier designs. Update current links when moving symbols. Keep historical artifacts intact.

Keep mechanical renames apart from logic changes so a reviewer can follow the diff and revert the affected slice. Compare against the baseline at the start of implementation. If a slice changes a public URL, copy, appearance, interaction, stored preference, analytics payload or deployment policy, split that decision out for explicit review. Use the local gate for browser and build evidence. Deployed bindings, actual GitHub Actions duration and production behavior require a deployment.

## Local implementation checks

A clean source copy passed `bun install --frozen-lockfile` and `bun run check` with 316 unit and component tests, 5 SSR tests and 41 Chromium tests. Vitest discovery against the base confirmed the retired demo suites and the replacement route and mark cases.

The build produced eight canonical pages and the 404 page. All local asset references resolved. The prerenderer rejected a lone shipped study and a template missing its app marker before writing a route. A three-project fixture produced gold, kbui, then Waveboard.

The 32 files in `build/` had the same SHA-256 tree digest before and after the test suites. The digest includes each sorted relative path and its file hash. GitHub Actions and a Pages deployment were outside this local run.

```text
77aee89816a0c19dca1f2c5b57a70a2ffcf27e38bee40b015d0a985332526bbd
```
