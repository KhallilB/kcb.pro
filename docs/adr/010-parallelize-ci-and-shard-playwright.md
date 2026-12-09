# 010 · Parallelize CI jobs and shard Playwright across runners

## Decision

Split CI into parallel `build`, `unit` and 4-way sharded `e2e` jobs, keeping Chromium, Firefox and WebKit on every pull request and deploying only the single `build/` artifact tested by all shards.

## Status

Proposed. Recorded 9 December 2026 in [PR #193](https://github.com/KhallilB/kcb.pro/pull/193).

## Context

Running lint, test typechecks, build, unit tests, SSR integration tests and all 6 Playwright projects sequentially in one `gate` job took ~8.5 minutes on `main` (run `48379021483`). Playwright alone took 5m 38s (66%) on a single runner with 2 workers, and two fake-timer Vitest files (`Eclipse.test.tsx`, `useTouchGesture.test.tsx`) took 80s each.

## Options considered

- Chosen — build once on plain `ubuntu-24.04`, run `unit` in parallel, and shard all 6 Playwright projects across 4 container runners with `fullyParallel: true` and `workers: 3`. Keeps full cross-browser coverage on PRs while cutting wall time without weakening [ADR 007](007-deploy-the-tested-build.md).
- Rejected — run Chromium only on PRs and defer Firefox/WebKit to `main`. Faster per PR, but browser-specific touch and layout regressions would land on `main` before CI caught them.
- Rejected — shard by browser engine (`chromium`, `firefox`, `webkit`). Simpler to read, but slower engines become the tail bottleneck instead of balancing all 309 tests evenly (`78/77/77/77`).

## Consequences

- Each CI run uses more total runner minutes (4 container startups instead of 1) in exchange for ~3x faster wall-clock feedback.
- Every E2E test must remain isolated under `fullyParallel: true`. A test that depends on prior test state must opt into serial mode locally with `test.describe.configure({ mode: 'serial' })` rather than disabling global parallelism.
- Any build-time environment flag that gates Playwright tests (such as `VITE_TOUCH_LAB`) must be passed to both `build` and `e2e`.
- `deploy` depends on `[build, unit, e2e]` directly instead of a single `gate` job; if branch protection is enabled later, require those job names or add a lightweight aggregator job.

## What this misses

Sharding does not remove fixed sleeps inside E2E specs or reduce single-file Vitest runtime locally. Those remain separate test-suite improvements.

## Threat model

Unchanged from [ADR 007](007-deploy-the-tested-build.md): fork PRs run `build`, `unit` and `e2e` without deployment secrets, and only same-repository PRs or `main` reach `deploy`.

## Non-goals

- Dropping Firefox or WebKit from pull request checks.
- Caching `node_modules` across jobs (`bun install --frozen-lockfile` takes 1–2s on CI).

## Revisit when

- Any `e2e` shard regularly exceeds ~3 minutes (add a shard or trim fixed waits in `tests/e2e/`).
- WebKit or Firefox shards show intermittent CPU-starvation timeouts (lower `workers` in `playwright.config.ts` from `3` to `2`).
- Total E2E runtime drops enough that the ~25s Playwright container startup dominates (reduce shard count).
- Branch protection requires a single stable status-check name (reintroduce a `gate` aggregator job).

## Adoption

- `.github/workflows/ci.yml` defines `build`, `unit`, `e2e` (`matrix.shard: [1, 2, 3, 4]`), `deploy` and `preview-comment`.
- `playwright.config.ts` enables `fullyParallel: true` and `workers: process.env.CI ? 3 : undefined`.
- `app/site/eclipse/useTouchGesture.test.tsx` lowers its default `settle()` window from `4000ms` to `1200ms`.

## Validation

- Local checks run: `bun run lint`, `bun run typecheck:tests`, `bun run build`, `bunx vitest run app/site/eclipse/useTouchGesture.test.tsx` (56/56 passed in 57.4s), `bun run test:integration` (5/5 passed in 103ms), and `bun run test:e2e:prebuilt -- --list --shard={1..4}/4` (verified `78/77/77/77` split).
- Remote check to verify on PR #193: all 4 `e2e` shards green across Chromium, Firefox and WebKit, followed by Cloudflare Pages preview deploy and comment.

## Links

[CI workflow](../../.github/workflows/ci.yml) · [Deployment guide](../deploying.md) · [ADR 007](007-deploy-the-tested-build.md) · [PR #193](https://github.com/KhallilB/kcb.pro/pull/193)
