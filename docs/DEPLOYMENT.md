# GitHub Pages deployment plan

**Status at Prompt 08B — verified locally and in CI, not deployed.** GitHub Pages is disabled. [SpecReplay CI](../.github/workflows/ci.yml) has read-only repository access and runs verification only. There is no deployment workflow.

## Build and verify

Use Node 24 from `.nvmrc` and the locked dependencies. In a clean checkout, run the following from the repository root.

```sh
npm ci --ignore-scripts
npm run check
npm run demo
npm run build
npm run build:pages
npx playwright install --with-deps chromium
npm run test:browser
npm run test:pages
```

| Command | Base | Result |
| --- | --- | --- |
| `npm run dev` | `/` | Development server on loopback |
| `npm run build` | `/` | Root-hosted files in `dist/` |
| `npm run build:pages` | `/specreplay/` | Project site in `build/pages/` |

The [Pages configuration](../vite.pages.config.ts) sets the [Vite project base](https://vite.dev/guide/static-deploy.html#github-pages) and disables copying arbitrary files from `public/`. The output directory contains `index.html` and `assets/` directly. Uploading `dist/` would send asset requests to the domain root. Nesting the output inside a second `specreplay/` directory would duplicate the project path.

Run `npm run test:pages` **after** rebuilding. The [tests](../tests/pages/site.test.ts) check the file inventory and mount the actual output only at `/specreplay/` on a temporary HTTP server. Chromium loads and refreshes the workspace. The checks exercise the script, stylesheet, SVG favicon and all Inter fonts, including subsets the example normally skips. The server returns 404 outside the mount and shuts down after testing.

## Intended hosting configuration

| Setting | Planned value |
| --- | --- |
| Repository and ref | `Thejas663/specreplay`, verified commit on `main` |
| Project URL | `https://thejas663.github.io/specreplay/` |
| Pages source | GitHub Actions |
| Build artifact | Contents of `build/pages/` only |
| Deployment environment | `github-pages`, restricted to `main` |

## Future deployment steps

Deployment requires a separate owner request. Keep pull requests and verification jobs read-only.

1. Confirm the selected commit passed all checks. Record its full SHA and the previous working deployment, if any.
2. In the repository's **Settings → Pages**, select **GitHub Actions** as the source. Configure the `github-pages` environment to accept deployments from `main`.
3. Follow [GitHub's custom workflow guidance](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) in a separate workflow. Start with a manual run restricted to `main`. Pin official actions to verified full commit SHAs. Build and test from the locked checkout with `contents: read`. Pass the verified `build/pages/` directory to `actions/upload-pages-artifact`.
4. Make the deploy job depend on the successful build and use the `github-pages` environment. Grant only that job `pages: write` and `id-token: write`. Use `actions/deploy-pages` and record the returned page URL, run and SHA.
5. In a fresh browser, load and refresh the project URL. Check HTTP status and content types, R2/T2, mobile update visibility and the two historical issues. Use synthetic data to verify JSON save and resume, Markdown export and reset. Check that review actions generate no network traffic.

## Rollback

If verification fails before deployment, leave the current site untouched. If a deployment fails its live checks, use the previous verified artifact if still available, or rebuild its exact SHA with its lockfile. Repeat the project-path tests and redeploy that artifact through the same protected environment. Recheck the site in a fresh browser. If the first deployment has no working predecessor, the owner can unpublish the site until a fix passes verification. No branch rewrite is needed.

## Privacy and distribution

The [08B verification record](PROGRESS.md#08b--production-readiness--2026-12-28) covers the generated files and module graph. The site includes the synthetic cricket and tournament inputs. It needs no Node runtime, MCP connection, credentials, remote fonts or analytics. Hosting serves public static assets. Local JSON imports, edits and exports stay in the browser. The optional PR link opens GitHub only when followed. The npm package remains private.

## Known limitations

- Local and CI checks cannot verify the future host's routing, cache or link previews. A repository rename or custom domain requires rechecking the Vite base and the preview URL in [index.html](../index.html).
- Rolldown warns about `"use client"` in Lucide's `Icon.mjs` and `context.mjs`. This app renders entirely in the browser, so there is no [React Server Component boundary](https://react.dev/reference/rsc/use-client) to preserve. Both warnings remain visible. Reassess if server rendering is introduced.
- Refresh starts a fresh example. Explicitly save review JSON and confirm the download before leaving. Exported files are plain text. Browser exit prompts and disk writes cannot be guaranteed.
- An exact quote establishes a text match. A reviewer still checks meaning, unsupported expectations and coverage.
