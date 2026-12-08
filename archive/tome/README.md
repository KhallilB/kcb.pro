# The portfolio book

The Tome was the interactive 3D book on the portfolio's home page. To run the original site, check out the signed tag `tome-v1`, then run `bun install --frozen-lockfile` and `bun run dev`.

[Why we archived the book](../../docs/adr/001-archive-the-book.md).

## Reuse the engine

Copy this folder into your project. Install the three packages the book uses.

```sh
bun add three@0.128.0 @fontsource/cinzel@5 @fontsource/eb-garamond@5
```

Load the Cinzel and EB Garamond fonts before mounting the book so it can paint them onto its pages. Build a `TomeData` object with your chapters, studies and contact links. Call `mountTome(host, opts)` with your data and navigation callbacks. Keep the returned handle and call `destroy()` when you remove the book. The original React shell uses the portfolio's `@app` imports and router.

## Files

| Path in this archive | Contents |
| --- | --- |
| `app/tome/` | Three.js engine, data shape, page mapping, cloud textures and their tests |
| `app/site/components/Layout.tsx` | Original shell that coordinates the book and list views |
| `app/site/components/TomeStage.tsx` | React wrapper, loading state and engine lifecycle |
| `app/site/components/ViewToggle.tsx` | 3D and 2D view switch |
| `app/site/home-view.ts` | Visitor's stored view preference |
| `app/styles/tome.css` | Book styles and transitions |
| `app/site/tome.test.tsx` | Book integration tests from the original site |
| [Book interaction and rendering guide](docs/the-tome.md) | Controls, page turns and rendering details |

## Engine contract

```ts
import type { TomeData } from './copy'
import type { TomePlace } from './place'

export interface TomeHandle {
  destroy(): void
  /** Wake from hide(); turns to place when given. */
  show(place: TomePlace | null): void
  /** Dolly into the page, then sleep until show(). */
  hide(): void
  /** Page being read; null while closed. */
  place(): TomePlace | null
}

export function mountTome(
  host: HTMLElement,
  opts: {
    data: TomeData
    onList: () => void
    onNavigate: (path: string) => void
    /** Pixels at the top the book must stay clear of. */
    insetTop: () => number
    /** Called once, after the first frame is drawn. */
    onReady?: () => void
    /** Called as the cover starts to open (true) or close (false). */
    onOpen?: (open: boolean) => void
  }
): TomeHandle | null
```

## React integration

The original site provider supplied these hooks to the React shell.

```ts
export interface TomeHooks {
  supportsWebGL: () => boolean
  load: () => Promise<{ mountTome: typeof mountTome }>
}
```
