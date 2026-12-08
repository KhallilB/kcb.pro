# 004 · Show the views a project has content for

## Decision

Offer Try for a playground, Watch for a video, Look for images and Read for a brief, falling back to the project mark in Try when none apply.

## Status

Accepted. Recorded 8 December 2026 from the implementation on main at `a4f749f`.

## Context

The two local demo components were unreachable. Waveboard had no local demo selected, and kbui always opened its hosted playground.

## Options considered

- Chosen — derive available views from content.
- Rejected — maintain local demos as fallbacks that neither project selected.

## Consequences

The kbui playground depends on its host. Once opened, its iframe stays mounted so visitors can switch views without losing their work.

## What this misses

A valid playground URL can still lead to an unavailable host.

## Threat model

Deriving the tabs protects visitors from empty views when an author supplies only some media.

## Non-goals

Generalizing the separate Waveboard game launcher, which belongs to the `waveboard` slug.

## Revisit when

A project needs a supported interactive demo that can run without an external host.

## Adoption

The field panel uses the shared view list. The unused demos and their kbui dependencies were removed.

## Validation

The panel tests cover the available views and iframe lifetime. The content guide specifies video posters, image order and captions.

## Links

[View rules](../../app/eclipse/phases.ts) · [Panel tests](../../app/site/eclipse/FieldPanel.test.tsx) · [Content guide](../content.md) · [PR #176](https://github.com/KhallilB/kcb.pro/pull/176)
