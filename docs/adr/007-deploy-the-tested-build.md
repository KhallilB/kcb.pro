# 007 · Deploy the build that passed the browser tests

## Decision

Build the site once, run Playwright against that build, then send the same files to Cloudflare Pages.

## Status

Accepted. Recorded 8 December 2026 from the implementation on main at `a4f749f`.

## Context

A successful test run only tells us about the files the browser received. Rebuilding for deployment could produce different files.

## Options considered

- Chosen — pass the tested build between CI jobs as an artifact.
- Rejected — run a second build in the deploy job, which would change what the tests establish.

## Consequences

Deployment waits for the checks and artifact transfer. A failed check leaves the previous deployment live.

## What this misses

Local browser tests exercise the built files. They cannot establish that Pages accepted the upload.

## Threat model

Fork PRs can run checks. Only same-repository PRs can use the preview deployment path.

## Non-goals

Deploying a preview for every fork.

## Revisit when

Pages can no longer accept direct uploads, or the site needs a different build per environment.

## Adoption

CI uses the Playwright container and a fresh preview server. Main deploys to production. Each successful PR deploy updates one comment with the URL, tested merge commit and PR head.

## Validation

The workflow uploads the build after the check step and downloads it for deployment. The comment job depends on a successful deploy.

## Links

[CI workflow](../../.github/workflows/ci.yml) · [Deployment guide](../deploying.md) · [PR #176](https://github.com/KhallilB/kcb.pro/pull/176)
