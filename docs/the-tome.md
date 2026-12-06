# How the Tome works

The Tome is the portfolio’s optional 3D book. It's built with Three.js r128 and lives in
`app/tome/engine.js`. The rest of the site only talks to it through a small handle.

## Reading it as a visitor

- Choose **Open the book** from home or open an existing chapter from its project page.
- Click the cover to open it. Turn pages by clicking the left or right page,
  dragging, or with the arrow keys, Page Up/Down or Space.
- Pull a coloured ribbon to jump to a chapter. Home closes the book; End jumps to
  the last page.
- Each project's chapter page has an "Open the project page" button that leaves the book
  for that project's 2D page, and a plate: the project's first screenshot, framed and
  captioned. Its notes page lists the project's own links under "Elsewhere", each
  opening in a new tab.
- Rows on the contents page jump to their chapter. The study links and "All my work"
  open the matching site page; "Code" opens GitHub in a new tab.
- **Close book**, L, or Escape returns to the page you opened it from.

## How it loads

1. `Layout.tsx` checks for WebGL and offers the book where it can run.
2. Hovering or focusing a book button starts the engine download. When you open
   the book, `TomeStage.tsx` calls `mountTome(host, options)`.
3. The engine paints every cover and texture onto canvases. The only files it loads
   are the chapter plates, the screenshots named by `media` in `projects.ts`. Then it
   waits up to 2.5 seconds for those and for the Cinzel and EB Garamond fonts, paints
   the pages so their text uses the right typeface, and starts drawing. A plate that
   arrives after that repaints its own page and the page behind it; one that never
   arrives leaves the chapter without a plate. Nothing of a plate shows through to the
   next leaf: a plate is on heavier stock than the page it sits on.

While the book opens, the gilt rule marks the download and scene setup.
The stage's `data-stage` attribute reports `fetching` or `drawing`.

The book counts as ready only when the engine calls `onReady` after its first drawn frame.
It then emerges from the clouds: it fades in behind the front cloud banks while the camera
drifts in from a quarter further back over 2.4 seconds, already at its resting tilt. The
caption fades first, then the lozenge lifts and dissolves over the real one.

The book floats in a pale, overcast sky: two layers of cloud behind it, shaded banks far
back and paler ones nearer. `app/tome/clouds.ts` draws each layer once, small, into a canvas
from SVG noise (one stitched tile repeated by `feTile`), and the page shows it as an `<img>`
scaled up by CSS. Drifting those images is compositor-only work, so the sky costs almost
nothing per frame. The mist drifts in one direction on a seamless loop; nearer layers move
faster, which makes the clouds seem to shift and reform. Two more
banks veil the closed book; their soft inner edges are baked into the images, because a
CSS mask there stalled the GPU every frame. When the cover starts to open, the engine calls `onOpen(true)`,
`TomeStage` sets `data-open`, and the veil slides out to either side; closing brings it back.

`mountTome` returns `null` if WebGL fails. The site then returns focus to the page heading and hides the book button.

## The engine's handle

```ts
const book = mountTome(host, { data, onList, onNavigate, insetTop, onReady, onOpen })

book.show(place) // wake up; turn to a place such as 'kbui' if given
book.hide() // zoom into the page and go to sleep
book.place() // which chapter is open now, or null while closed
book.destroy() // free the WebGL context and every texture
```

The engine calls back into the site:

- `onList()` when the reader presses L or Escape.
- `onNavigate(path)` when a link painted on a page is clicked.
- `insetTop()` to learn how much space to leave at the top for the close button.

## Switching between 3D and 2D

The book is built once and then kept. Switching to 2D doesn't destroy it:

- **Hiding:** the camera zooms toward the page you last touched while the overlay
  fades and grows slightly. When the zoom finishes, the animation loop stops
  completely, so a hidden book uses no CPU or GPU.
- **Showing:** the same in reverse. The overlay fades in and the camera pulls back.
  Because the scene already exists, this is instant.
- **Keeping your place:** `app/tome/place.ts` maps chapters to site pages:

  | Book chapter      | Site page                  |
  | ----------------- | -------------------------- |
  | About             | `/about`                   |
  | Waveboard         | `/work/waveboard`               |
  | kbui              | `/work/kbui`               |
  | Work studies      | `/studies` and every study |
  | Contents, Contact | stay where you are         |

  Open from a project to go to its chapter. Close returns to your original page
  and button. Use a chapter's **Open the project page** action to go to that page.

With "reduce motion" turned on, every transition is instant.

## Debugging the 3D scene

Two things make the book hard to check with the usual tools:

- **Headless browsers can't show it.** Playwright's software WebGL never puts the
  canvas into screenshots, and is too slow to animate it anyway. The e2e tests swap
  in a stub engine for this reason.
- **Screenshots of a canvas can be stale.** Some embedded or background browser
  panes don't repaint the canvas until something on the page changes.

What works: read frames straight from the renderer inside a real browser. Add a
temporary dev-only line near the end of `mountTome`:

```js
if (import.meta.env.DEV)
  window.__tome = { scene, camera, renderer, coverState, claspState, sheets }
```

Then, in the browser console, render a frame and copy it to a 2D canvas you can
inspect or save:

```js
const { renderer, scene, camera } = window.__tome
renderer.render(scene, camera)
const shot = document.createElement('canvas')
shot.width = 640
shot.height = 400
shot.getContext('2d').drawImage(renderer.domElement, 0, 0, 640, 400)
open(shot.toDataURL()) // or read pixels with getImageData
```

Useful tricks:

- **Freeze a moment:** set both `t` and `target` on `coverState`, `claspState` or a
  sheet (for example `coverState.t = coverState.target = 0.35`). The book holds that
  pose, so you can study it.
- **Find a stray object:** hide meshes one at a time (or half at a time) and count
  pixels in the area where the glitch shows. The first hide that clears it is your
  object.

Remove the `window.__tome` line before committing.
