# 001 · Keep the old portfolio book as an archive

## Decision

Keep the reusable book code in `archive/tome/` and preserve the runnable original at the `tome-v1` tag.

## Status

Accepted. Recorded 8 December 2026 from the implementation on main at `a4f749f`.

## Context

Eclipse replaced the 3D book. The engine still has value to anyone reusing the book in another project.

## Options considered

- Chosen — archive the reusable parts here.
- Rejected — keep the book running alongside Eclipse, which would keep Three.js in the live app.

## Consequences

The archive can drift from today’s dependencies. The tag preserves the versions that worked together.

## What this misses

The Eclipse build says nothing about whether the book runs with newer libraries.

## Threat model

Keeping archived code outside the app protects maintainers from shipping it by accident.

## Non-goals

Maintaining the old progress ledger.

## Revisit when

The book becomes a supported part of the live site again.

## Adoption

The site now opens Eclipse. The archive contains the engine, components and reuse guide.

## Validation

The `tome-v1` tag exists, and the live package manifest has no Three.js dependency.

## Links

[Book reuse guide](../../archive/tome/README.md) · [Live dependencies](../../package.json)
