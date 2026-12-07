# How Eclipse works

Eclipse shows one screen with a place for each published project. Each place has a real URL. Cloudflare Pages serves it as HTML, and React hydrates the same route to animate the fields, disc and link icons.

## From a field to a page

`app/portfolio/content/` holds the profile, projects and studies. A project’s field describes its colour, mark and demo. The catalog validator checks the complete collection before prerendering. [Content guide](content.md).

`app/eclipse/fields.ts` selects listed project fields and shipped study fields, orders them by colour, and maps them to URLs. The shell, page metadata and prerenderer use those rules. There are four public places at launch.

| Path              | What opens                               |
| ----------------- | ---------------------------------------- |
| `/`               | The Work fields and contact links        |
| `/work/waveboard` | Waveboard and its interactive task board |
| `/work/kbui`      | kbui and its controls                    |
| `/about`          | The full bio                             |

When a Studies side is published, it adds `/studies` and `/studies/<slug>`. Unknown routes render the 404 page. Cloudflare Pages handles legacy redirects in `public/_redirects`.

## Motion and interaction

React Router owns the current place. Following a field link, opening the bio, or navigating with browser Back and Forward changes the URL. The shell in `app/site/eclipse/Eclipse.tsx` uses that place to set the spring targets, focus the active control and make inactive content inert.

| Change                                                       | Where it belongs                                    |
| ------------------------------------------------------------ | --------------------------------------------------- |
| Disc size, field shapes, link positions or space for the bio | `app/eclipse/geometry.ts`                           |
| Timing and spring integration                                | `app/eclipse/spring.ts`                             |
| Disc movement, icon poses and opacity for a frame            | `app/eclipse/frame.ts`                              |
| Project marks and contact glyphs                             | `app/eclipse/marks.ts`                              |
| Animation scheduling, reduced motion and remeasurement       | `app/site/eclipse/useMotion.ts`                     |
| Reading content sizes and writing the frame into the DOM     | `app/site/eclipse/paint.ts`                         |
| Layout, type and styles before hydration                     | `app/styles/eclipse.css`                            |
| Waveboard task rules and the two demo views                  | `app/eclipse/plan.ts` and `app/site/eclipse/demos/` |
| Recognizing drags                                            | `app/eclipse/gesture.ts`                            |
| Finger-driven spring values and release velocity             | `app/eclipse/scrub.ts`                              |
| Touch wiring and gesture surfaces                            | `app/site/eclipse/useTouchGesture.ts`               |
| Snapping after browser back gestures                         | `app/site/eclipse/ua-transition.ts`                 |

The core modules are independent of the DOM. After hydration, the motion loop advances springs with elapsed time. A timer keeps them moving if animation frames stall. Reduced motion snaps to the target. The bio scrolls within the disc when its paragraphs exceed the available room.

## Build and checks

`bun run build` checks the installed kbui versions, typechecks the app and builds client and server bundles with Vite. The prerenderer validates the catalog and renders each published path to HTML in `build/`, along with `404.html`. A direct project or bio link includes its content and a way back with JavaScript off.

The kbui demo uses the shared Switch, RadioGroup and NumberField with their component styles. The stylesheet and React package versions must match. Update them together and commit the lockfile. The kbui checks workflow validates the Renovate policy when its configuration or dependency files change.

| Command                    | What it checks                                                     |
| -------------------------- | ------------------------------------------------------------------ |
| `bun run test`             | Domain rules, components, motion and server rendering              |
| `bun run test:integration` | Prerendered HTML and route contracts                               |
| `bun run test:e2e`         | Navigation, keyboard focus, reduced motion and real browser layout |
| `bun run check`            | Lint, build and the test suites                                    |

The previous 3D engine is preserved with its integration code. [Book archive](../archive/tome/README.md).
