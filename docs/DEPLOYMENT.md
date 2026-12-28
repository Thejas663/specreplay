# SpecReplay on GitHub Pages

**[Open the public workspace](https://thejas663.github.io/specreplay/)**

The [first deployment](https://github.com/Thejas663/specreplay/actions/runs/52296599034) published [`e2f72ea51af7af2f183137ae2edd4cdb6eb9482c`](https://github.com/Thejas663/specreplay/commit/e2f72ea51af7af2f183137ae2edd4cdb6eb9482c) on 2026-12-28. All 11 public files matched the verified artifact byte for byte. [Live verification](PROGRESS.md#09a--public-deployment--2026-12-28) covered fresh Chromium, Firefox and WebKit sessions.

## Configuration

| Setting | Value |
| --- | --- |
| Repository and source | `Thejas663/specreplay` · GitHub Actions · HTTPS enforced |
| Trigger | Manual `workflow_dispatch` on `main` only |
| Build | Ubuntu, Node 24 from `.nvmrc`, `npm ci --ignore-scripts` |
| Project base | `/specreplay/` |
| Artifact | `github-pages` containing `index.html` and `assets/` directly from `build/pages/` |
| Deploy job | Protected `github-pages` environment, branch `main` only, no tags |

[Standard CI](../.github/workflows/ci.yml) checks changes without publishing. The separate [deployment workflow](../.github/workflows/deploy-pages.yml) pins official actions to full commit SHAs. The build job has `contents: read` and checks out the dispatched commit without persisting credentials. Only the dependent deploy job receives `pages: write` and `id-token: write`. It deploys the same run's artifact without rebuilding or checking out source.

## Verify a candidate locally

Use Node 24 in a clean checkout. These commands reproduce the checks on Linux.

```sh
npm ci --ignore-scripts
npm run check
npm run demo
NODE_ENV=production npm run build
NODE_ENV=production npm run build:pages
npx playwright install --with-deps chromium
npm run test:browser
npm run test:pages
```

`npm run dev` and the `dist/` build use `/`. The [Pages configuration](../vite.pages.config.ts) forces production even if the parent process uses development mode, ignores local environment files and disables copying `public/`. The workflow requires `build/pages/` to be absent before building. It uploads only this directory after all checks pass. Never upload a local build or add a second `specreplay/` directory inside the artifact.

The [Pages tests](../tests/pages/site.test.ts) check the file inventory, reject development diagnostics and checkout paths, then serve the output only under `/specreplay/` on loopback. Chromium loads and refreshes the page. Checks cover the script, stylesheet, SVG favicon and all Inter font subsets.

## Redeploy

1. Verify the intended `main` SHA and its successful [CI run](https://github.com/Thejas663/specreplay/actions/workflows/ci.yml). Record the currently live SHA for rollback.
2. Open [Deploy SpecReplay to GitHub Pages](https://github.com/Thejas663/specreplay/actions/workflows/deploy-pages.yml), select **Run workflow** and choose `main`. The equivalent command is `gh workflow run deploy-pages.yml --repo Thejas663/specreplay --ref main`.
3. Check that the dispatched SHA matches the candidate. Wait for **build** and **deploy** to succeed. Record the run, SHA and environment URL.
4. Open that URL in a fresh signed-out browser and refresh it. Check HTTP status, content types and artifact bytes. Exercise R2/T2, historical issues, mobile follow-up, JSON save and resume, Markdown export, editing and reset with synthetic data. Confirm that review actions cause no uploads.

## Rollback

A failed build cannot publish. If a live deployment needs rollback, restore the last verified application and build configuration in a new revert or corrective commit on `main`. Preserve unrelated changes. Wait for CI, dispatch the workflow again and repeat the live checks. This rebuilds from the restored source and keeps the branch history intact. If the first deployment must be withdrawn before a fix is available, the owner can [unpublish the site](https://github.com/Thejas663/specreplay/settings/pages).

## Known limitations

- GitHub serves public files. Imported JSON, edits, notes and export generation stay in the browser. The PR link opens GitHub when followed. The npm package remains private and the read-only MCP server runs locally.
- Reloading starts a fresh example. Save and confirm JSON before leaving. Exports are plain text. Browser exit prompts and disk writes cannot be guaranteed.
- Both builds retain Lucide's two `"use client"` directive warnings. The browser-only workspace has no [React Server Component boundary](https://react.dev/reference/rsc/use-client).
- Exact quotation confirms a text match. A reviewer still checks meaning, unsupported expectations and coverage.
