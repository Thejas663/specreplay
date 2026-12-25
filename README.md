# SpecReplay

SpecReplay checks the evidence behind generated software specifications and test cases. Two read-only MCP tools run locally. `audit_trace` checks citations against one snapshot. `review_changes` compares requirements by ID and identifies the specifications and tests to revisit, even when a quote still matches.

The cricket example includes a cancellation test that cites the policy verbatim and assumes a full refund. The audit checks the quotation. A reviewer decides whether the policy supports the refund.

## Run the demo

Use Node.js 24 with npm. Open the project folder in your editor. The folder should contain this README and `package.json`. After extracting the ZIP, run `git init -b main` here if there is no project-local Git repository. Confirm `git rev-parse --show-toplevel` points to this folder before staging files.

```sh
node --version
npm ci --ignore-scripts
npm run check
npm run demo
```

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

`src/audit.ts` and `src/review.ts` contain the shared Zod schemas and deterministic TypeScript functions. Both can run in a browser without Node.js or MCP. `src/server.ts` exposes them over stdio. `scripts/demo.ts` and `tests/server.test.ts` use real SDK clients with a separate server process. Both tools accept data directly, take no file paths, make no network calls and return structured results with the same JSON as a text fallback.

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

## Build it further

Continue with Prompt 03 in [BUILD_GUIDE.md](BUILD_GUIDE.md) to build the browser review workspace. See [the progress log](docs/PROGRESS.md) for verified results and [the study protocol](docs/RESEARCH.md) before collecting data. All examples are synthetic.

Official references: [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) · [Codex MCP](https://developers.openai.com/codex/mcp/) · [Antigravity MCP](https://antigravity.google/docs/mcp/) · [Codex project instructions](https://developers.openai.com/codex/guides/agents-md/).
