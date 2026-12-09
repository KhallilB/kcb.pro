# Deploying kcb.pro

GitHub Actions builds and tests the site, then uploads the gated `build/` artifact to Cloudflare Pages. Merge to `main` to ship to production. For a preview, open a pull request in this repository. After each successful deployment, CI updates one PR comment with the preview URL, the tested merge commit and the PR head.

| Event | Result after checks pass |
| --- | --- |
| Push or merge to `main` | Production on `kcb.pro` and `www.kcb.pro` |
| Open or update a same-repository pull request | Cloudflare Pages preview |
| Open or update a fork pull request | Checks run without a deployment |
| Manually run CI on `main` | Production deployment |

CI splits verification into parallel jobs: `build` runs lint, test typechecks and the production build on `ubuntu-24.04`, uploading the `build/` artifact; `unit` runs unit and SSR integration tests in parallel; and a sharded `e2e` matrix downloads that exact `build/` artifact and runs Playwright in the official container (which includes Chromium, WebKit, Firefox and their system dependencies). When you upgrade Playwright, match the image tag in the workflow to the version resolved in `bun.lock`.

The `deploy` job runs only after `build`, `unit` and all `e2e` shards pass, downloading the same `build/` artifact and uploading it with Wrangler. A failed check leaves the current deployment in place. [CI workflow](../.github/workflows/ci.yml) · [Why we deploy the tested build](adr/007-deploy-the-tested-build.md) · [Why CI runs in parallel shards](adr/010-parallelize-ci-and-shard-playwright.md).

## Tuning and maintaining CI

Keep these knobs aligned as the suite grows or tools upgrade:

| Knob | Where | When to change it |
| --- | --- | --- |
| E2E shard count (`1..4`) | `.github/workflows/ci.yml` (`e2e.strategy.matrix.shard` and `--shard`) | Add a shard if E2E wall time climbs past ~3 minutes; remove one if container startup (~25s) dominates |
| CI browser workers (`3`) | `playwright.config.ts` (`workers`) | Tuned for 4-vCPU `ubuntu-24.04` runners so 1 vCPU stays free for the preview server; drop to `2` if WebKit or Firefox flake under load |
| Test-level parallelism | `playwright.config.ts` (`fullyParallel: true`) | Keep enabled so shards split tests evenly; if one spec needs order, add `test.describe.configure({ mode: 'serial' })` inside that spec only |
| Offline E2E | `tests/e2e/fixtures.ts` (lint enforces importing `test` from it) | Specs answer every non-local request with an empty page, so an external site such as the kbui playground iframe can't stall `page.goto`. If a spec needs real external content, stub it with `page.route` |
| Build-time test flags | `.github/workflows/ci.yml` (`VITE_TOUCH_LAB`) | Pass any flag that gates prerendered test routes to **both** `build` and `e2e`, or one job will build routes the other skips |
| Playwright image & Bun version | `.github/workflows/ci.yml` | Match `mcr.microsoft.com/playwright` to `@playwright/test` in `bun.lock`, and `bun-version` in `build`/`unit` to `packageManager` in `package.json` |
| Fake-timer `settle()` windows | `app/site/eclipse/*.test.tsx` | Keep defaults near real spring settle time (~1200ms) instead of multi-second windows that simulate unrelated idle roll-call pulses |
| Branch protection checks | Repository settings / `.github/workflows/ci.yml` | `deploy` currently depends on `[build, unit, e2e]` directly; if you enable required status checks on `main`, require those jobs or add a thin `gate` aggregator job |

## Configuration

| Setting | Value |
| --- | --- |
| Pages project | `kcb-pro` at `kcb-pro.pages.dev` |
| Production branch | `main` |
| Custom domains | `kcb.pro`, `www.kcb.pro` |
| Cloudflare account ID | `0b827447f7f4b7fc3434ebb1a9bdef91` |
| Deployment secret | `CLOUDFLARE_API_TOKEN` |
| Workflow tools | Bun `1.3.11`, Wrangler `4.151.3` |

The project uses Pages Direct Upload. Change build and deployment behaviour in the GitHub workflow. You can rerun the production workflow from the command line.

```sh
gh workflow run CI --repo KhallilB/kcb.pro --ref main
```

If the deployment token expires, create a Cloudflare API token with **Account → Cloudflare Pages → Edit**, limited to the account above. Set the repository secret with the following command, then rerun the failed job. GitHub CLI will prompt for the value.

```sh
gh secret set CLOUDFLARE_API_TOKEN --repo KhallilB/kcb.pro
```

## Verify a deployment

Use the preview or production URL from the workflow summary. Check the response status and redirects on that host.

| Request | Expected response |
| --- | --- |
| `/`, `/work/waveboard`, `/work/kbui`, `/about` | 200 with the requested place’s HTML |
| `/work/waveboard/look`, `/work/waveboard/read`, `/work/kbui/look`, `/work/kbui/read` | 200 with the requested view |
| `/work/waveboard/watch` | 302 to `/work/waveboard` |
| `/work`, `/work/gallery` | 302 to `/` |
| `/work/bezl` | 302 to `/work/waveboard` |
| `/definitely-not-a-page` | 404 with the site’s 404 page |

```sh
bunx wrangler pages deployment list --project-name kcb-pro
curl -sS -o /dev/null -w '%{http_code}\n' https://kcb.pro/work/waveboard
curl -sSI https://kcb.pro/work/gallery
```

## Deploy by hand

If CI is unavailable, start from a clean, current checkout of `main`. Use a Wrangler account with Pages access, run the checks and upload the resulting build.

```sh
bun install --frozen-lockfile
bunx playwright install chromium webkit firefox
bunx wrangler login
bun run check && bun run deploy
```

## Hidden-game counts

In the `kcb-pro` Pages project's **Settings → Bindings**, add an Analytics Engine binding named `GAME_EVENTS`. Use `kcb_game_events` for production and a separate dataset for previews. Redeploy after setting the bindings. The build includes the Pages worker and limits its route to `/api/game-events`. [Cloudflare Pages bindings](https://developers.cloudflare.com/pages/functions/bindings/#analytics-engine)

A shared event contains the game name and the interaction. Scores stay in the player's browser. [How score storage and sharing work](adr/006-keep-game-preferences-local.md). To see how often people find the game and keep playing, run this query through the Analytics Engine SQL API.

```sql
SELECT blob1 AS game, blob2 AS interaction, SUM(_sample_interval) AS events
FROM kcb_game_events
WHERE timestamp >= NOW() - INTERVAL '7' DAY
GROUP BY game, interaction
ORDER BY events DESC
```

The local build preview prints accepted events in its terminal. A deployed endpoint returns 204 for an accepted event and 503 if its dataset binding is missing.
