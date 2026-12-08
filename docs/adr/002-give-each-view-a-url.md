# 002 · Give each published view a URL that works before JavaScript loads

## Decision

Use the same route rules to render HTML, set page metadata and open a view in the browser.

## Status

Accepted. Recorded 8 December 2026 from the implementation on main at `a4f749f`.

## Context

Waveboard opens on Watch. A visitor sharing Read needs a link that opens the write-up directly. An earlier URL helper dropped the selected view.

## Options considered

- Chosen — give the first view the short project URL and the others a suffix.
- Rejected — link every view to the same project URL, which loses the visitor’s selection.

## Consequences

Changing the content can change which view opens at the short URL. Switching views replaces the history entry so Back leaves the project.

## What this misses

Legacy redirects have separate rules in Cloudflare Pages.

## Threat model

A shared route definition protects visitors from links that show different content before and after the app loads.

## Non-goals

Adding a Back-button stop for every tab switch.

## Revisit when

A view needs a permanent URL even after its content moves or disappears.

## Adoption

The shell, metadata and prerenderer use the route module. `/work/waveboard/read` opens Read directly.

## Validation

The server-rendering suite checks the HTML for direct visits. Check both that HTML and in-page navigation when changing a route.

## Links

[Route rules](../../app/eclipse/routes.ts) · [HTML tests](../../app/site/render.integration.test.tsx) · [PR #176](https://github.com/KhallilB/kcb.pro/pull/176)
