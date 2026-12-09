# How Eclipse works

Eclipse shows one screen with a place for each published project. Each place has a real URL. Cloudflare Pages serves it as HTML, and React hydrates the same route to animate the fields, disc and link icons.

## From a field to a page

`app/portfolio/content/` holds the profile, projects and studies. A project’s field describes its colour, mark and optional playground URL. The build validates `fullCatalog` before prerendering. The site uses `listedCatalog`, which filters out hidden projects and keeps all studies. [Content guide](content.md).

`app/eclipse/fields.ts` selects listed project fields and shipped study fields and orders them by colour. The shell, metadata and prerenderer use `app/eclipse/routes.ts` to resolve and enumerate public routes. [Why each view has a URL](adr/002-give-each-view-a-url.md).

| Path                                      | What opens                         |
| ----------------------------------------- | ---------------------------------- |
| `/`                                       | The Work fields and contact links  |
| `/work/waveboard`                         | Waveboard’s recorded walkthrough   |
| `/work/kbui`                              | The embedded kbui playground       |
| `/work/waveboard/look`, `/work/kbui/look` | The selected project’s screenshots |
| `/work/waveboard/read`, `/work/kbui/read` | The selected project’s write-up    |
| `/about`                                  | The full bio                       |

When a Studies side is published, it adds `/studies` and `/studies/<slug>`. Unknown routes render the 404 page. Cloudflare Pages handles legacy redirects in `public/_redirects`.

## Motion and interaction

React Router owns the current place. Following a field link, opening the bio, or navigating with browser Back and Forward changes the URL. The shell in `app/site/eclipse/Eclipse.tsx` uses that place to set the spring targets, focus the active control and make inactive content inert.

| Change                                                                                           | Where it belongs                                                                                                                    |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Disc size, field shapes, link positions, space for the bio, and which way each field slides open | `app/eclipse/geometry.ts`                                                                                                           |
| Timing and spring integration                                                                    | `app/eclipse/spring.ts`                                                                                                             |
| Disc movement, icon poses and opacity for a frame                                                | `app/eclipse/frame.ts`                                                                                                              |
| Project marks and contact glyphs                                                                 | `app/eclipse/marks.ts`                                                                                                              |
| React motion lifecycle and first-open memory                                                     | `app/site/eclipse/useMotion.ts`                                                                                                     |
| Frame scheduling, reduced motion, tab labels and cleanup                                         | `app/site/eclipse/sceneMotion.ts`                                                                                                   |
| Measuring disc text and field panels                                                             | `app/site/eclipse/measureScene.ts`                                                                                                  |
| Applying the frame to SVG and CSS                                                                | `app/site/eclipse/paint.ts`                                                                                                         |
| Layout, type and styles before hydration                                                         | `app/styles/eclipse.css`                                                                                                            |
| Project view availability and rendering                                                          | `app/eclipse/phases.ts` and `app/site/eclipse/FieldPanel.tsx`                                                                       |
| Project icon games (Waveboard runner and kbui linked switches)                                   | `app/eclipse/wave-runner.ts`, `app/eclipse/switch-puzzle.ts`, `app/site/eclipse/WaveGame.tsx` and `app/site/eclipse/SwitchGame.tsx` |
| Recognizing drags and rubber-band resistance                                                     | `app/eclipse/gesture.ts`                                                                                                            |
| Finger-driven spring values and release velocity                                                 | `app/eclipse/scrub.ts`                                                                                                              |
| Touch wiring and gesture surfaces                                                                | `app/site/eclipse/useTouchGesture.ts`                                                                                               |
| Snapping after browser back gestures                                                             | `app/site/eclipse/ua-transition.ts`                                                                                                 |

The core modules are independent of the DOM. After hydration, the motion loop advances springs with elapsed time. A timer keeps them moving if animation frames stall. [Why one scheduler owns motion](adr/005-use-one-motion-scheduler.md). Reduced motion snaps to the target. The bio scrolls within the disc when its paragraphs exceed the available room.

On touchscreens, a one-finger drag moves the scene. Releasing it either follows the same route as the matching control or returns the scene to rest. [Why touch uses the existing springs](adr/009-drive-touch-with-scene-springs.md).

## Build and checks

`bun run build` typechecks the app and worker, then builds client and server bundles with Vite. The prerenderer validates the catalog and renders each published path to HTML in `build/`, along with `404.html`. A direct project or bio link includes its content and a way back with JavaScript off.

The playground loads from kbui’s site when you first open Try. Its iframe stays mounted when you switch views. A field without a playground, media or brief displays its mark.

| Command                    | What it checks                                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `bun run typecheck:tests`  | TypeScript checks for Vitest and Playwright in separate projects                                              |
| `bun run test`             | Domain rules, components, motion and the event handler                                                        |
| `bun run test:integration` | Prerendered HTML and route contracts                                                                          |
| `bun run test:e2e`         | Navigation, keyboard focus, reduced motion and real browser layout                                            |
| `bun run check`            | Lint, typecheck tests, build once, run both Vitest suites and test that build in Chromium, WebKit and Firefox |

For the reason each test runner has its own TypeScript project, see [ADR 008](adr/008-typecheck-each-test-runner.md).

The previous 3D engine is preserved with its integration code. [Book archive](../archive/tome/README.md).
