# kcb.pro

Open Waveboard to watch its walkthrough, kbui to try the component playground, or Showcast to watch three captioned product demos. The + beside my introduction opens my bio. Four links along the disc lead to email, GitHub, LinkedIn and my résumé. [Visit kcb.pro](https://kcb.pro).

## Run it locally

Use Bun 1.3.11. Run these commands from the repository root.

```sh
bun install --frozen-lockfile
bun run dev
```

To check the production site locally, run `bun run build` followed by `bun run preview`. The preview serves the prerendered pages on port 4173, including redirects and 404s.

## Where documentation and work belong

| What you’re writing | Where it goes |
| --- | --- |
| How to edit projects, views, studies or profile copy | [Content guide](docs/content.md) |
| How routes, rendering and motion work today | [Architecture guide](docs/architecture.md) |
| How to check, preview or deploy the site | [Deployment guide](docs/deploying.md) |
| Why we made an architectural choice | One numbered record in the [ADR index](docs/adr/README.md) |
| A proposal, implementation plan or unfinished task | A [GitHub issue](https://github.com/KhallilB/kcb.pro/issues) for work that spans PRs, or the PR description for a single change |
| How to run or reuse the retired 3D book | [Book archive](archive/tome/README.md) (runnable tag `tome-v1`) |

Update the relevant guide in the same PR as the behavior it describes. If a change has a tracking issue, link it from the PR. If it makes an architectural decision, link the ADR from the PR and the guide where readers will encounter that choice.
