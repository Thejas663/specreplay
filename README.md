# SpecReplay

SpecReplay shows which tests and specifications need review when a requirement changes, even if their quotations still match.

**[Live demo](https://thejas663.github.io/specreplay/)** · [Video (38s, MP4)](https://github.com/Thejas663/specreplay/releases/download/v0.1.0/specreplay-demo.mp4) · [PR #1](https://github.com/Thejas663/specreplay/pull/1) [![SpecReplay CI](https://github.com/Thejas663/specreplay/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Thejas663/specreplay/actions/workflows/ci.yml)

<a href="https://github.com/Thejas663/specreplay/releases/download/v0.1.0/specreplay-demo.mp4">
  <picture>
    <source media="(max-width: 600px)" srcset="docs/screenshots/09a/mobile.png">
    <img src="docs/assets/workspace.png" alt="Watch the review of T2. The workspace highlights R2’s tournament exception alongside the matching quote and the unresolved refund question.">
  </picture>
</a>

## See SpecReplay in action

In the synthetic cricket example, **R2** says “Allow cancellation at least 24 hours before practice.” [The proposed change](docs/PR_REVIEW.md#tournament-demonstration) adds “Tournament bookings are exempt.”

Only **T2** cites R2. Its quote still matches, but the test expects a successful cancellation **and a full refund**. R2 never promises a refund. A reviewer must check which bookings the test covers and find support for that expectation.

Try **Needs clarification** and add a note. Edit R2 from 24 to 12 hours and confirm the warning. SpecReplay clears the stale decision and note, returns T2 to **Pending** and flags the quote mismatch. T3’s earlier mismatch and T4’s missing requirement stay under **Existing issues**.

## How it works

The [shared TypeScript core](docs/ARCHITECTURE.md) validates inputs with Zod, compares full requirement text by ID and checks each citation against its source. A changed or removed rule puts every previously linked test or specification in the review queue.

- <a name="run-the-browser-workspace"></a><a name="review-a-change"></a>**[Browser workspace](docs/WORKSPACE.md)** — Review diffs, record decisions and notes, resume from JSON or export a [Markdown report](examples/tournament-review.md). Imported files stay in your browser.
- <a name="audit-and-review-from-the-terminal"></a>**[Standalone CLI](docs/CLI.md)** — Audit local files, compare revisions or create a pending review for the workspace.
- <a name="mcp-demo"></a><a name="connect-an-mcp-client"></a><a name="mcp-tool-contracts"></a>**[MCP server](docs/MCP.md)** — Call <a name="contract-of-audit_trace"></a>[`audit_trace`](docs/MCP.md#contract-of-audit_trace) and <a name="contract-of-review_changes"></a>[`review_changes`](docs/MCP.md#contract-of-review_changes) as read-only tools over stdio from an editor.
- <a name="compare-committed-requirements"></a>**[GitHub Actions](docs/PR_REVIEW.md)** — Compare the base trace with proposed requirements and post an advisory [job summary](https://github.com/Thejas663/specreplay/actions/runs/51995651815). Editing a citation in the PR cannot hide the original link.

## Quick start

From the repository root with Node.js 24 and npm, start the React workspace with Vite.

```sh
node --version
npm ci --ignore-scripts
npm run dev
```

Open the loopback URL Vite prints. To run the same example in a terminal, use the CLI directly.

```sh
npm run --silent cli -- audit --input examples/cricket.json
npm run --silent cli -- review --previous examples/cricket.json --next examples/tournament-requirements.json
```

## Tests and continuous integration

[CI](.github/workflows/ci.yml) runs both TypeScript checks, the MCP demo, two production builds and **143 tests** on Ubuntu. The suite includes 103 unit and integration tests, 37 browser tests and three Pages tests. Local verification requires Git and Playwright Chromium.

```sh
npm run check
npm run demo
npm run build
npx playwright install chromium
npm run test:browser
npm run build:pages
npm run test:pages
```

## Limitations

<a name="what-counts-as-reviewed"></a><a name="local-files-and-stale-decisions"></a><a name="large-comparisons"></a>
**Semantic review is required.** SpecReplay checks explicit citations deterministically. It cannot infer missing links, prove coverage, judge meaning or evaluate an LLM. [Reviewer decisions](docs/WORKSPACE.md#what-counts-as-reviewed) leave the evidence findings intact. [Save JSON](docs/WORKSPACE.md#local-files-and-stale-decisions) before leaving the tab. There is no autosave.

## Project references

[Mobile view](docs/screenshots/09a/mobile.png) · [Large comparisons](docs/WORKSPACE.md#large-comparisons) · [Input limits](docs/MCP.md#mcp-tool-contracts) · [Performance](docs/PERFORMANCE.md) · [Deployment and rollback](docs/DEPLOYMENT.md) · [Build guide](BUILD_GUIDE.md) · [Verification log](docs/PROGRESS.md) · [Study protocol](docs/RESEARCH.md)
