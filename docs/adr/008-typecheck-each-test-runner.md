# 008 · Typecheck Vitest and Playwright separately

## Decision

Run a TypeScript check for each test runner as part of `bun run check` before building the app.

## Status

Accepted. Recorded 8 December 2026 from the implementation on main at `a4f749f`.

## Context

The app’s TypeScript project excluded tests. Four reads in tests assumed a nullable value was present. Running the tests hadn’t caught them.

## Options considered

- Chosen — give each suite its own TypeScript project.
- Rejected — share one set of globals, which would let Playwright tests use Vitest helpers that aren’t available at runtime.

## Consequences

New test directories need to be included in the matching TypeScript project as well as the runner.

## What this misses

Typechecking catches invalid reads and unavailable helpers. A test can still assert the wrong behavior.

## Threat model

Each project limits which runner-specific globals a test author can use by mistake.

## Non-goals

Replacing runtime tests or changing the app’s TypeScript settings.

## Revisit when

A runner changes its globals or a new test suite needs its own environment.

## Adoption

Vitest includes its globals and DOM matchers. Playwright takes its types from its runner. `bun run typecheck:tests` runs both projects.

## Validation

PR #182 fixed the four nullable reads. Run the typecheck command to verify both projects after adding or moving tests.

## Links

[Vitest project](../../tsconfig.vitest.json) · [Playwright project](../../tsconfig.playwright.json) · [Check command](../../package.json) · [PR #182](https://github.com/KhallilB/kcb.pro/pull/182)
