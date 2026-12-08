# 003 · Validate the full catalog before publishing fields

## Decision

Validate every entry before prerendering, then build pages from listed projects with fields and shipped studies with fields.

## Status

Accepted. Recorded 8 December 2026 from the implementation on main at `a4f749f`.

## Context

Authors can hide a project and bring it back later. Checking only visible entries lets an error sit unnoticed until publication.

## Options considered

- Chosen — check the full catalog on every build.
- Rejected — check only published entries, which delays feedback on hidden work.

## Consequences

A hidden entry can block publication. Each side needs two to six fields with a fixed colour set and clockwise order for each count. Studies may also have zero fields.

## What this misses

Catalog checks cannot tell whether the share image and its description match the home page.

## Threat model

The build catches authoring mistakes such as publishing a single study field or using the wrong palette.

## Non-goals

Generating the share artwork from the catalog.

## Revisit when

The site needs to publish a single field or let authors choose the order independently of colour.

## Adoption

The prerenderer validates the full catalog. Adding a third home field puts gold first and moves Waveboard last.

## Validation

The content guide lists each valid palette. When the home layout changes, recapture the share image and check its alt text against the result.

## Links

[Content guide](../content.md) · [Validator](../../app/portfolio/domain/validate.ts) · [Prerenderer](../../scripts/prerender.ts) · [PR #179](https://github.com/KhallilB/kcb.pro/pull/179)
