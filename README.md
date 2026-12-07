# kcb.pro

My portfolio opens on two coloured fields around a black disc. Open the blue field to try Waveboard’s task board, or the vermilion field to try the controls in kbui. The + beside my introduction opens my bio. Four links along the disc lead to email, GitHub, LinkedIn and my résumé. [Visit kcb.pro](https://kcb.pro).

## Run it locally

Use Bun 1.3.11. Run these commands from the repository root.

```sh
bun install --frozen-lockfile
bun run dev
```

To check the production site locally, run `bun run build` followed by `bun run preview`. The preview serves the prerendered pages on port 4173, including redirects and 404s.

## Work on the site

- To change the introduction, contact links, projects or studies, follow the [content guide](docs/content.md).
- For the route model, animation and static build, read the [architecture guide](docs/architecture.md).
- GitHub Actions checks each change and uploads the site to Cloudflare Pages. See the [deployment guide](docs/deploying.md).

The earlier portfolio was a 3D book. The runnable version is tagged `tome-v1`. Its engine, React components and reuse instructions are in the [book archive](archive/tome/README.md).
