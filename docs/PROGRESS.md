# SpecReplay build log

## 01 · Local verification complete

- Git root verified as the specreplay-mcp project folder. The initial files were uncommitted at this stage.
- Node 24.12.0 passed the TypeScript check and nine tests, including a real MCP client and server over stdio.
- The original demo and the 24-to-12-hour replay completed with `audit_trace`.
- The editor connection remains unverified. Local terminal results cover the SDK client.

## 02 · Change-impact analysis complete · 2026-12-25

- Added `reviewChanges` and the read-only `review_changes` tool. The comparison indexes complete source text by ID, groups affected specs and tests by rule and preserves each citation's status before and after the edit.
- Changed `src/audit.ts`, `src/review.ts`, `src/server.ts`, `scripts/demo.ts`, `tests/review.test.ts`, `tests/server.test.ts`, `README.md` and `docs/PROGRESS.md`. Both synthetic fixtures and the dependency lockfile are unchanged.
- `/usr/local/bin/node --version` returned `v24.12.0`. `npm run check` passed strict TypeScript and all 24 tests (21 unit, 3 real stdio). A separate TypeScript check of the two core modules with ES2023 and DOM libraries and no ambient Node types also passed.
- `npm run demo` discovered both tools. The original 24-to-12-hour replay changed T2's citation from exact to mismatched. Comparing [the original trace](../examples/cricket.json) with [the tournament snapshot](../examples/tournament-requirements.json) changed only R2. Only T2 entered review, with its quote still exact. T3 and T4 retained their previous citation issues.
- No blockers for Prompt 02. The editor connection remains unverified and is scheduled for Prompt 05.

### Demo output

```text
> specreplay-mcp@0.1.0 demo
> node scripts/demo.ts

Discovered MCP tools: audit_trace, review_changes

A • Original cricket-net policy
  S1 → R1   exact_quote
  T1 → R1   exact_quote
  T2 → R2   exact_quote
  T3 → R3   quote_mismatch
  T4 → R9   unknown_requirement
  Missing test evidence: R3
  Missing spec evidence: R2, R3

B • Same tests, R2 changed from 24 to 12 hours in memory
  S1 → R1   exact_quote
  T1 → R1   exact_quote
  T2 → R2   quote_mismatch
  T3 → R3   quote_mismatch
  T4 → R9   unknown_requirement
  Missing test evidence: R2, R3
  Missing spec evidence: R2, R3

Review T2 manually. Does either policy promise a refund?

C • Tournament exception added to the original policy
  Changed requirements: R2
  Review T2 → R2   exact_quote → exact_quote
  Existing issue T3 → R3   quote_mismatch
  Existing issue T4 → R9   unknown_requirement
```

## Private GitHub checkpoint

- The first checkpoint, `53863e0`, contains the completed work from Prompts 01 and 02. GitHub confirmed `Thejas663` as author and committer. Local `main` tracks `origin/main` in the private [Thejas663/specreplay](https://github.com/Thejas663/specreplay) repository.
- Node 24.12.0 passed `npm run check` (24 tests) and `npm run demo` before the initial commit. The staged files passed the credential and personal-path scan.
- Follow the [Git workflow](../AGENTS.md#git-workflow) when shipping each subsequent milestone.

## 03 · Browser review workspace complete · 2026-12-25

- Implemented in `8616cfd`. Added `index.html`, React components, styles, the logo, browser TypeScript settings and input, diff and comparison helpers in `web/`. Updated `package.json` and `package-lock.json`. Added `tests/workspace.test.ts` and `tests/browser/workspace.test.ts`. Updated the README, build guide and this log with [desktop](screenshots/workspace_desktop.png) and [mobile](screenshots/workspace_mobile.png) captures.
- The workspace uses the existing schemas, `auditTrace` and `reviewChanges` directly. The two MCP contracts and synthetic fixtures are unchanged. Local edits recalculate the review queue while retaining all original citation problems. Data lives in the current tab only.
- Node 24.12.0 installed dependencies with `npm ci --ignore-scripts`. `npm run check` passed both TypeScript checks and 34 tests, including all 24 original tests. `npm run demo` passed both MCP tools and all three scenarios. `npm run build` produced `dist/`. Vite reported two nonblocking warnings about Lucide's `use client` directives. The production module list contained both shared engines and no Node built-ins, server code or MCP modules.
- `npm run test:browser` passed eight Chromium tests covering the tournament exception, 12-hour replay, no changes, duplicate and malformed imports, an empty proposal, proposal editing, reset, keyboard focus and mobile behavior. Long IDs, literal HTML, repeated citations and repaired issues were also checked.
- Ran `npm run dev -- --strictPort` at `http://127.0.0.1:5173/`. Inspected the 1440 × 900 and 390 × 844 layouts. Tested the production build in Chromium and WebKit with no browser console errors or warnings. Fixed reset retaining filters, a highlight wrapping onto a blank space and outside-tap handling in WebKit.
- No Prompt 03 blockers. The live editor connection remains a separate Prompt 05 check.

## 04 · Next build

Run Prompt 04 in [BUILD_GUIDE.md](../BUILD_GUIDE.md) for human review decisions and export.

## Remaining milestones

- [ ] 04 · Record decisions and export a pull-request summary.
- [ ] 05 · Verify both tool calls in the Codex extension.
- [ ] 06 · Validate the release from a clean copy and add CI.

For each completed milestone record date, changed files, actual commands and results, blockers and the next prompt number.
