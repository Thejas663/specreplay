# SpecReplay

**[Open the live SpecReplay demo](https://thejas663.github.io/specreplay/)** · [Example pull request](https://github.com/Thejas663/specreplay/pull/1) · [Deployment record](docs/DEPLOYMENT.md)

SpecReplay shows which specifications and tests to revisit when a requirement changes. It follows explicit citations, compares the complete text of each rule and keeps previous citation problems separate from new review work. The demo opens with synthetic data. Files you import stay in your browser.

Run the [CLI](docs/CLI.md) against local files, record decisions in the React workspace or call the read-only MCP tools `audit_trace` and `review_changes` from an editor. All three use the same [TypeScript core](docs/ARCHITECTURE.md).

## See SpecReplay in action

[Draft PR #1](https://github.com/Thejas663/specreplay/pull/1) adds a tournament exception to a fictional cricket booking policy. The [GitHub requirement review](https://github.com/Thejas663/specreplay/actions/runs/51995651815) ran successfully. [Replaying the same merge](docs/PR_REVIEW.md#tournament-demonstration) flagged just one test, **T2**.

T2 still quotes R2 exactly. R2 describes cancellation timing and never promises a refund. T2 expects one. A reviewer needs to check which bookings the test covers and what evidence supports the refund.

## Quick start

Use Node.js 24 with npm in the folder containing `package.json`. The repository's `.nvmrc` selects Node 24.

```sh
node --version
npm ci --ignore-scripts
```

### Audit and review from the terminal

```sh
npm run --silent cli -- audit --input examples/cricket.json
npm run --silent cli -- review --previous examples/cricket.json --next examples/tournament-requirements.json
```

Only R2 changed. T2 needs review even though its quote still matches. T3 and T4 remain separate historical issues. To start a browser review with these inputs, save a version 1 file.

```sh
npm run --silent cli -- review --previous examples/cricket.json \
  --next examples/tournament-requirements.json --name "Tournament bookings" \
  --format review-json --output "Tournament review.json"
```

Use **Import JSON → Saved review → Resume review** in the workspace. The CLI refuses to replace existing files unless you pass `--force`. Use `--format json` for the engine result or `--format markdown` for a review report.

Exit **0** means success, including findings by default. Exit **1** means `--fail-on-review` found affected pairs and still emitted the report. Exit **2** means an argument, input or operational error. See the [CLI reference](docs/CLI.md) for the complete contract.

### Compare committed requirements

[SpecReplay Requirement Review](docs/PR_REVIEW.md) compares [the tracked cricket trace](traces/cricket.json) on the PR base with the proposed merge into `main`. It uses the original artifacts even when the PR changes their citations. Affected pairs are advisory. Reviewers assess meaning, missing links and coverage.

With Git installed and both full commit IDs available locally, run the same comparison from a trusted checkout.

```sh
npm run --silent review:git -- --base "$BASE_SHA" --head "$MERGE_SHA" --trace traces/cricket.json
```

The command prints Markdown. Use `--review-json` with a new file path to save the complete pending review for the workspace.

### Run the browser workspace

```sh
npm run dev
```

Open [the local workspace](http://127.0.0.1:5173/) or the loopback URL printed by Vite if that port is occupied. The browser processes your files locally without an MCP process or an upload. Save a review file before leaving the tab. Reloading opens a fresh example.

![The live workspace shows R2's tournament exception beside T2's matching quote and the question about refunds.](docs/screenshots/09a/desktop.png)

[Live mobile workspace](docs/screenshots/09a/mobile.png) · [Completed review with one update to make](docs/screenshots/09a/mobile_follow_up.png) · [Sample Markdown report](examples/tournament-review.md)

### Review a change

1. The **Built-in example** opens [the cricket trace](examples/cricket.json) alongside [the tournament proposal](examples/tournament-requirements.json). R2 adds an exception outside T2's exact quote. Read **Why review?** beneath the quote and check whether R2 supports the expected outcome. The example question and [PR #1](https://github.com/Thejas663/specreplay/pull/1) link stay out of imported and edited comparisons.
2. In T2, set **Reviewer decision** to **Needs clarification**. Choose **Add note** and enter “Which policy supports T2’s full refund expectation?” The evidence status stays the same. Progress shows one reviewed pair and one unresolved question.
3. Select **Export → Export Markdown report** for a pull request. Choose **Export → Save review JSON** to keep a resumable copy. Check your downloads, then select **I saved the file**. To reopen it, use **Import JSON → Saved review**, choose the file and select **Resume review**.
4. Edit R2, replace 24 with 12 and confirm **Apply and clear review**. T2 returns to **Pending**, the old note disappears and the quote now mismatches. **… → Restore original** removes the change from the queue. **Existing issues** still shows T3's previous mismatch and T4's missing R9.

Use **+** to add a proposed requirement and **…** to remove one. **Changed** includes additions and removals. Expand a card to see all its quotes, change the decision or edit the optional note (up to 2,000 characters). **Clear** removes both the decision and note after confirmation.

The first keyboard control, **Skip to review**, moves focus past the header and requirement list. Press `/` outside fields and dialogs to search IDs or text in either snapshot. Use arrow keys in the list, Enter to select and Escape to dismiss a dialog. On narrow screens **Requirements** opens the list.

### Large comparisons

SpecReplay highlights word changes, including small edits near the 4,000-character limit. When a replacement exceeds 256 token insertions and deletions combined, a notice explains why the comparison shows both complete texts without word highlighting. The audit and review queue still use the exact sources.

**Existing issues** shows up to 40 citations per page. Use the previous and next buttons or jump to a page by number. Citations for the same artifact under one requirement stay together. **View rule** opens the source when available. The total count, saved JSON and Markdown report cover the entire review regardless of page or filters.

### What counts as reviewed

Overall progress counts each affected requirement and artifact ID pair once, across all filters. Repeating a citation adds no work. An artifact linked to two changed rules needs two decisions. The **Change review** tab counts distinct affected artifacts. **Existing issues** counts individual original citation problems. A mismatch against a known rule can also need review if that rule changes. A previously missing reference stays historical.

| Decision | Reviewed | Unresolved | Next action |
| --- | --- | --- | --- |
| Pending | No | Yes | Inspect the evidence and expected behaviour. A note alone leaves the decision pending. |
| Still valid | Yes | No | No update requested. |
| Update needed | Yes | No | Track the artifact update separately and check its citations. |
| Needs clarification | Yes | Yes | Resolve the question with the requirement owner. |

**Review complete** means no pairs remain pending or in need of clarification. Follow-up updates may still be outstanding. Human decisions never change the machine findings. Exact quotations alone cannot establish semantic correctness or test coverage.

### Local files and stale decisions

All three JSON inputs require UTF-8. A leading UTF-8 byte order mark is optional. If a file has invalid bytes, SpecReplay identifies the field and leaves the open review intact. Re-export that file as UTF-8 from its original source.

Editing a proposal preserves untouched line endings, including mixed LF and CRLF. New breaks follow the first line ending in the current text, defaulting to LF. The 4,000-character limit counts both characters of each stored CRLF.

- **Import JSON → Trace and proposal** accepts a complete trace object with `requirements` and `artifacts`, plus a proposed requirements array. An empty array removes every original rule. The trace filename becomes the review name. When replacing a review, the confirmation shows how many existing entries will carry over.
- Matching IDs retain work only if the original and proposed text, artifact kind and text, and all quotes for that pair still match. Whitespace and duplicate counts matter. Citation order does not. Changed inputs clear the old decision and note and flag the affected pair for review. Removal counts as a change. If a pair leaves the queue, its old decision cannot reappear on a later edit.
- **Save review JSON** downloads a version 1 object with `version`, `name`, `input` (`previous` and `nextRequirements`) and `decisions`. Each entry stores `requirementId`, `artifactId`, `decision`, `note` and a `basis` containing the reviewed text, kind and sorted quotes. A removed proposal uses `null`. Untouched pairs default to Pending. Files contain the full inputs and notes in plain text.
- **Saved review** replaces the session with the file's inputs and decisions. SpecReplay validates the file and recomputes both analyses. Duplicate or dangling entries, unknown fields, imported machine results, unsupported versions and malformed files leave the open session intact. A valid entry with outdated evidence returns to Pending. Files have no signature or reviewer authentication.
- **Export Markdown report** covers the full comparison even while searching or filtering. It includes original and revised rules, affected artifacts, reasons, citation status, decisions, notes, historical issues, unresolved pairs and follow-up work. Imported prose is escaped. The report is for sharing and cannot resume a session.

For unsaved changes, **I saved the file** clears the exit warning only for the exported revision. SpecReplay cannot verify that a download reached disk. If it was blocked or cancelled, dismiss the prompt and try again. Dismissing it or exporting Markdown keeps the warning active. Further edits require a new JSON export and confirmation.

There is no autosave, cloud sync or review history. Reset, clearing a review and replacing unsaved work require confirmation. Browsers may skip exit warnings, especially on mobile.

## Tests and continuous integration

```sh
npm run check
npm run demo
npm run build
```

`check` runs both TypeScript checks and the unit and integration tests. `demo` exercises both tools over stdio. `build` writes the static workspace to `dist/`. The separate browser suite starts its own loopback server. Install Playwright's Chromium once if it is missing.

```sh
npx playwright install chromium
npm run test:browser
npm run build:pages
npm run test:pages
```

The [GitHub Pages build](docs/DEPLOYMENT.md) targets `/specreplay/` and writes to `build/pages/`. The Pages tests serve those files on loopback with no root fallback. A separate [manual workflow](.github/workflows/deploy-pages.yml) builds, verifies and deploys from `main`. Pushing a commit runs CI without updating the public site.

[SpecReplay CI](.github/workflows/ci.yml) runs these checks on Ubuntu for pushes and pull requests to `main`, with manual runs also available. [View GitHub Actions runs](https://github.com/Thejas663/specreplay/actions/workflows/ci.yml).

The separate [PR workflow](.github/workflows/specreplay-review.yml) writes an advisory impact summary to GitHub Actions. It skips unchanged traces and fails on invalid comparisons.

The 143 tests include 103 unit and integration tests, 37 Chromium workspace tests and three Pages checks. Git is required for the isolated revision fixtures. Both builds emit two [Lucide directive warnings](docs/DEPLOYMENT.md#known-limitations). See the [verification log](docs/PROGRESS.md) for production browser checks and [performance measurements](docs/PERFORMANCE.md) for large comparisons.

### MCP demo

The demo starts a separate server process and discovers both tools over standard input/output (stdio). It audits the original trace, replays the audit with a 12-hour cancellation rule, then compares the **original** trace with the tournament rules. The fixtures stay intact. No API key, model download, web server or database is needed.

| Observation | Original rule | After changing R2 |
| --- | --- | --- |
| T1 cites the overlapping-booking rule | Exact quote | Exact quote |
| T2 cites the cancellation rule | Exact quote | Quote mismatch |
| T3 invents SMS delivery | Quote mismatch | Quote mismatch |
| T4 cites a missing R9 | Unknown requirement | Unknown requirement |
| Rules missing exact test evidence | R3 | R2, R3 |

Neither policy promises a refund. A cancellation 24 hours ahead would still be allowed under the 12-hour rule, but the old test misses the new boundary.

In the tournament comparison, R2 keeps the 24-hour rule and adds “Tournament bookings are exempt.” **Only T2 needs review.** Its quote remains exact, but a reviewer needs to check which bookings the test covers. S1 and T1 still cite unchanged R1. T3's quote mismatch and T4's reference to missing R9 appear separately as existing issues.

## Connect an MCP client

Run `npm run config` from the folder you intend to keep. It prints two configuration snippets using the local Node executable and the absolute server path. Keep the chosen configuration local and regenerate it if you move the folder or change Node installations.

1. When chatting in the **Codex extension**, use the first snippet, a TOML table for `.codex/config.toml` in this trusted project. Merge into the existing file if present. Keep existing settings. A project-level config loads only for trusted projects. Restart the extension and open a new conversation.
2. When chatting in **Antigravity's native agent**, use the second snippet. Merge the `specreplay` entry into `mcpServers` in `.agents/mcp_config.json` for this project. You can inspect custom servers via the agent panel's MCP Servers menu. Refresh servers or reopen the workspace.

One connection is enough. The editor launches the server. `npm start` runs the same server directly, so it waits for protocol input in a quiet terminal. Use `npm run demo` for visible output.

**First live request**

> Call the registered specreplay MCP tool audit_trace with the exact contents of examples/cricket.json. Return the tool name, T2 status and IDs missing exact test evidence. If unavailable, report the connection error and stop.

Look for a tool call in the agent's activity and compare its output to the original-rule column above. A working terminal demo verifies the server and its SDK client. Your editor connection requires this separate check.

## MCP tool contracts

The [local server](src/server.ts) accepts data directly over stdio. Neither tool accepts file paths, makes network calls or stores a session. Both return structured results with the same JSON as a text fallback. Your editor or MCP client controls what it sends to the server and how it handles results.

### Contract of audit_trace

Use [the cricket example](examples/cricket.json) as an input template. Each requirement has a unique ID and source text. Each artifact has a unique ID, a kind (`spec` or `test`), its text and an evidence array. An empty evidence array is allowed. A citation contains a requirement ID and a nonblank, case-sensitive, contiguous quote.

- `links` lists one result per citation, using a zero-based `evidenceIndex` within each artifact. A quote can refer only to its cited rule.
- `artifactsWithoutEvidence` lists items with zero citations. Items with incorrect citations appear in `links`.
- `requirementsWithoutTestEvidence` and `requirementsWithoutSpecEvidence` list rules with no exact quote for that kind. One matching link suffices even if another fails.
- `semanticReview` always says `required`. Even a coincidental one-word match can pass. A human must check whether the cited evidence supports the behaviour. Text formatting changes can also invalidate a quote.

The input accepts 1–100 requirements, up to 200 artifacts and up to 10 citations per artifact. IDs start with an ASCII letter or digit and allow up to 64 letters, digits, dots, underscores or hyphens in total. Each nonblank text or quote is limited to 4,000 UTF-16 code units. Input order determines audit report order.

### Contract of review_changes

Pass the complete [cricket trace](examples/cricket.json) as `previous` and the array in [the tournament snapshot](examples/tournament-requirements.json) as `nextRequirements`. For example, with both JSON values already loaded, the shared function and an MCP client accept the same input.

```ts
import { reviewChanges } from "./src/review.ts";

const input = { previous: cricketTrace, nextRequirements: tournamentRequirements };
const report = reviewChanges(input);
const result = await client.callTool({ name: "review_changes", arguments: input });
```

`previous` follows the full audit contract. `nextRequirements` accepts 0–100 requirements. An empty array removes all previous requirements. Each snapshot must have unique requirement IDs. Duplicate artifact IDs, blank text and unexpected fields also fail validation.

- `added`, `removed`, `changed` and `unchanged` list IDs. The comparison matches case-sensitive IDs and checks the entire source text, including whitespace. A renamed ID counts as a removal and an addition. Reordering rules has no effect.
- `impacts` contains one entry per changed or removed requirement, including uncited rules. Each entry gives `oldText`, `newText`, a reason (`source_text_changed` or `requirement_removed`), and deduplicated `affectedSpecIds` and `affectedTestIds`. Removed rules have `newText: null`. Additions alone have no previous dependencies.
- `citations` within each impact records every link's `artifactId`, zero-based `evidenceIndex`, `previousStatus` and `nextStatus`. Requirement and artifact IDs sort lexicographically. Citations for the same artifact follow evidence order.
- `existingIssues` preserves every previous `quote_mismatch` and `unknown_requirement`, even if the next snapshot resolves it. A mismatched quote still links an artifact to a known rule. Adding a previously missing ID keeps the old issue separate from the review queue.

The comparison follows explicit citations only. Uncited dependencies require independent review. A flagged test may still be valid, and an exact quotation alone cannot establish correctness. Both tools return `semanticReview` set to `required`.

## Project references

Both registered tools have been verified in Codex against the browser example. See [architecture and data flow](docs/ARCHITECTURE.md) and the [build guide](BUILD_GUIDE.md) for development details. All examples are synthetic. The [study protocol](docs/RESEARCH.md) covers research separately.

Official references: [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) · [Codex MCP](https://developers.openai.com/codex/mcp/) · [Antigravity MCP](https://antigravity.google/docs/mcp/) · [Codex project instructions](https://developers.openai.com/codex/guides/agents-md/).
