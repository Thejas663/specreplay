# SpecReplay

SpecReplay shows which specifications and tests to revisit when a requirement changes. The browser workspace and two read-only MCP tools use the same TypeScript engines. `audit_trace` checks citations against one snapshot. `review_changes` compares full requirement text by ID, even when a quote still matches.

The cricket example includes a cancellation test that cites the policy verbatim and assumes a full refund. The audit checks the quotation. A reviewer decides whether the policy supports the refund.

## Run the browser workspace

Use Node.js 24 with npm in the folder containing `package.json`.

```sh
node --version
npm ci --ignore-scripts
npm run dev
```

Open [the local workspace](http://127.0.0.1:5173/) or the loopback URL printed by Vite if that port is occupied. The workspace runs entirely in the browser without an MCP process. Save a review file before leaving the tab. Reloading opens a fresh example.

![A reviewer asks about T2's refund while its quotation still matches](docs/screenshots/review_desktop.png)

[Mobile workspace](docs/screenshots/review_mobile.png) · [Sample Markdown report](examples/tournament-review.md)

### Review a change

1. The [cricket trace](examples/cricket.json) opens alongside the [tournament proposal](examples/tournament-requirements.json). R2 adds an exception. Only T2 needs review. **Quote still matches** confirms the quoted words survived the change.
2. In T2, set **Reviewer decision** to **Needs clarification**. Choose **Add note** and enter “Does the refund apply to tournament bookings?” The evidence status stays the same. Progress shows one reviewed pair and one unresolved question.
3. Select **Export → Export Markdown report** for a pull request. Choose **Export → Save review JSON** to keep a resumable copy. Check your downloads, then select **I saved the file**. To reopen it, use **Import JSON → Saved review**, choose the file and select **Resume review**.
4. Edit R2, replace 24 with 12 and confirm **Apply and clear review**. T2 returns to **Pending**, the old note disappears and the quote now mismatches. **… → Restore original** removes the change from the queue. **Existing issues** still shows T3's previous mismatch and T4's missing R9.

Use **+** to add a proposed requirement and **…** to remove one. **Changed** includes additions and removals. Press `/` outside fields and dialogs to search IDs or text in either snapshot. Use arrow keys in the list, Enter to select and Escape to dismiss a dialog. On narrow screens **Requirements** opens the list. Expand a card to see all its quotes, change the decision or edit the optional note (up to 2,000 characters). **Clear** removes both the decision and note after confirmation.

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

## Verify the workspace and MCP tools

```sh
npm run check
npm run demo
npm run build
```

`check` runs separate Node and browser TypeScript checks, the workspace regression tests and the original core and stdio tests. `build` writes the static browser app to `dist/`. The separate browser suite starts its own loopback server. Install Playwright's Chromium once if it is missing.

```sh
npx playwright install chromium
npm run test:browser
```

On Node 24.12.0, a clean install passed both TypeScript checks, 64 unit and integration tests, 28 Chromium tests, the stdio demo and the production build. The build emits two Lucide directive warnings. The production workspace was also verified in Firefox and WebKit at widths from 320 to 1440 pixels. See the [verification log](docs/PROGRESS.md) and [performance measurements](docs/PERFORMANCE.md).

### MCP demo

The demo starts a separate server process and discovers both tools over standard input/output (stdio). It audits the original trace, replays the audit with a 12-hour cancellation rule, then compares the **original** trace with the tournament rules. The fixtures stay intact. No API key, model download, web server or database is needed.

| Observation | Original rule | After changing R2 |
| --- | --- | --- |
| T1 cites the overlapping-booking rule | Exact quote | Exact quote |
| T2 cites the cancellation rule | Exact quote | Quote mismatch |
| T3 invents SMS delivery | Quote mismatch | Quote mismatch |
| T4 cites a missing R9 | Unknown requirement | Unknown requirement |
| Rules missing exact test evidence | R3 | R2, R3 |

T2 adds a refund in both runs. A human reader spots that unsupported claim. The tool sees only the link and quotation. At 12 hours' notice the policy is more permissive, so a cancellation 24 hours ahead would still be allowed. The old test misses the new boundary. This distinction is the heart of the demo.

In the tournament comparison, R2 keeps the 24-hour rule and adds “Tournament bookings are exempt.” **Only T2 needs review.** Its quote remains exact, but a reviewer needs to check which bookings the test covers. S1 and T1 still cite unchanged R1. T3's quote mismatch and T4's reference to missing R9 appear separately as existing issues.

## Connect to Codex inside Antigravity

Run `npm run config` from the folder you intend to keep. It prints two configuration snippets using the local Node executable and the absolute server path. Reprint them if you move the folder or change Node installations.

1. When chatting in the **Codex extension**, use the first snippet, a TOML table for `.codex/config.toml` in this trusted project. Merge into the existing file if present. Keep existing settings. A project-level config loads only for trusted projects. Restart the extension and open a new conversation.
2. When chatting in **Antigravity's native agent**, use the second snippet. Merge the `specreplay` entry into `mcpServers` in `.agents/mcp_config.json` for this project. You can inspect custom servers via the agent panel's MCP Servers menu. Refresh servers or reopen the workspace.

One connection is enough. The editor launches the server. `npm start` runs the same server directly, so it waits for protocol input in a quiet terminal. Use `npm run demo` for visible output.

**First live request**

> Call the registered specreplay MCP tool audit_trace with the exact contents of examples/cricket.json. Return the tool name, T2 status and IDs missing exact test evidence. If unavailable, report the connection error and stop.

Look for a tool call in the agent's activity and compare its output to the original-rule column above. A working terminal demo verifies the server and its SDK client. Your editor connection requires this separate check.

## What runs where

`src/audit.ts` and `src/review.ts` contain the shared Zod schemas and deterministic TypeScript functions. The React app under `web/` imports both directly. `web/workspace.ts` groups the results by requirement and artifact, while `web/diff.ts` only controls the visual diff. The browser bundle includes its own Inter fonts and icons. The independent TypeScript modules `web/decisions.ts`, `web/reviewFile.ts` and `web/report.ts` handle review state, versioned files and Markdown generation.

`src/server.ts` exposes the same core over stdio. `scripts/demo.ts` and `tests/server.test.ts` use real SDK clients with a separate server process. Both tools accept data directly, take no file paths, make no network calls and return structured results with the same JSON as a text fallback.

### Contract of audit_trace

Use [the cricket example](examples/cricket.json) as an input template. Each requirement has a unique ID and source text. Each artifact has a unique ID, a kind (`spec` or `test`), its text and an evidence array. An empty evidence array is allowed. A citation contains a requirement ID and a nonblank, case-sensitive, contiguous quote.

- `links` lists one result per citation, using a zero-based `evidenceIndex` within each artifact. A quote can refer only to its cited rule.
- `artifactsWithoutEvidence` lists items with zero citations. Items with incorrect citations appear in `links`.
- `requirementsWithoutTestEvidence` and `requirementsWithoutSpecEvidence` list rules with no exact quote for that kind. One matching link suffices even if another fails.
- `semanticReview` always says `required`. Even a coincidental one-word match can pass. A human must check whether the cited evidence supports the behaviour. Text formatting changes can also invalidate a quote.

The input accepts 1–100 requirements, up to 200 artifacts and up to 10 citations per artifact. Text and quotes are bounded at 4,000 characters each. Input order determines audit report order. SpecReplay stores no history.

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

Both registered tools have been verified in Codex against the browser example. See the [build guide](BUILD_GUIDE.md) and [verification log](docs/PROGRESS.md) for development details. All examples are synthetic. See the [study protocol](docs/RESEARCH.md) before collecting data.

Official references: [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) · [Codex MCP](https://developers.openai.com/codex/mcp/) · [Antigravity MCP](https://antigravity.google/docs/mcp/) · [Codex project instructions](https://developers.openai.com/codex/guides/agents-md/).
