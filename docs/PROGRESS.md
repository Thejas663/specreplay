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

## 04 · Human review and export complete · 2026-12-26

- Added pair-level decisions and optional notes in `web/decisions.ts` (`a3337f1`). Each affected requirement–artifact pair counts once across the workspace. Pending and Needs clarification are unresolved. Clarification counts as reviewed, and Update needed tracks follow-up work. A reviewer can mark an item Still valid without changing its evidence status.
- Added `web/reviewFile.ts`, `web/report.ts` and shared JSON reading in `web/input.ts` (`5df7e41`). Version 1 saves the name, both input snapshots, decisions, notes and the text and citations each decision used. Resume validates the file and runs both engines again. The Markdown report includes all affected pairs, reasons, quotes, historical problems, unresolved items and follow-up actions regardless of filters.
- Integrated the controls in `web/App.tsx`, `web/Review.tsx`, `web/Dialogs.tsx`, `web/ActionMenu.tsx`, `web/ReviewControls.tsx`, `web/controls.css` and `web/main.tsx` (`bdbb283`). Changing either rule text, the artifact kind or text, or that pair's supporting quotes clears its obsolete decision and note. A stale pair reopens as Pending. Replacing inputs preserves matching work after confirmation. Restoring an unchanged rule removes its pairs from the queue.
- Updated the [README](../README.md), build guide and this log. Captured the [desktop](screenshots/review_desktop.png) and [mobile](screenshots/review_mobile.png) views and downloaded the [sample tournament report](../examples/tournament-review.md) from the production build. Both original JSON fixtures, the MCP tools, dependencies and lockfile are unchanged.

### Verification

- Node 24.12.0 ran `npm run check`. Both strict TypeScript checks and all 52 tests passed, including the 34 previous tests, 10 decision tests in `tests/decisions.test.ts` and 8 file and report tests in `tests/exports.test.ts`. The generated report matches the checked-in sample byte for byte.
- `npm run test:browser` passed all 14 Chromium tests in `tests/browser/workspace.test.ts`. Coverage includes cancelled and invalid imports, real downloads, keyboard input and focus, duplicate citations, clearing, filtering, empty and completed queues, and desktop and mobile workflows.
- Verified the example on loopback. R2/T2 retained **Quote still matches** alongside **Needs clarification** and “Does the refund apply to tournament bookings?” Saving and reopening JSON restored both human fields. A 24-to-12-hour edit changed the quote to a mismatch and reset T2 to Pending without preserving the obsolete note. Decisions on R1/S1 and R1/T1 survived. Confirmed the browser exit prompt in Chromium.
- `npm run demo` discovered both tools over stdio and passed the original, 12-hour and tournament scenarios. `npm run build` produced the static app. Vite reported two module-level directive warnings from Lucide's `Icon.mjs` and `context.mjs`. Both declare `"use client"`. This build runs entirely in the browser. Kept the warnings visible and the bundler configuration unchanged.
- Inspected desktop and mobile renders from 320 to 1440 pixels wide. Tested the development server at `http://127.0.0.1:5173/` and production preview in Chromium, plus production preview in WebKit and Firefox. Downloads, re-import and invalidation passed across all three engines with no console errors, warnings or horizontal overflow. Fixed an overlapping notification and made stale decisions visible even after collapsing a card.
- No blockers. Reviews live in the open tab until saved. There is no autosave or reviewer authentication. Download initiation clears the unsaved flag, and browsers cannot guarantee exit prompts or confirm the file reached disk.

## 05B · Live Codex MCP verification complete · 2026-12-26

- Invoked both registered `specreplay` tools directly in this Codex session. Each tool's structured result matched its JSON text fallback.
- `audit_trace` received the complete [cricket trace](../examples/cricket.json). S1, T1 and T2 had exact quotes. R3 lacked exact test evidence. R2 and R3 lacked exact specification evidence.
- `review_changes` received the same trace as `previous` and the [tournament requirements](../examples/tournament-requirements.json) as `nextRequirements`. Only R2 changed. R1 and R3 stayed unchanged, with no additions or removals. Only T2 needed review and its citation stayed `exact_quote` before and after.
- The Chromium workspace and [browser report](../examples/tournament-review.md) agreed with the live results. T2 showed **Quote still matches**. T3 → R3 (`quote_mismatch`) and T4 → R9 (`unknown_requirement`) remained under **Existing issues**. Both tools returned `semanticReview: "required"`. A reviewer still needs to assess T2's full-refund expectation.
- On Node 24.12.0, `npm run check` passed both TypeScript checks and all 52 tests. `npm run test:browser` passed all 14 Chromium tests with loopback access. `npm run demo` separately passed the original, 12-hour and tournament scenarios over stdio.
- Updated only [BUILD_GUIDE.md](../BUILD_GUIDE.md) and this log. The project-local MCP configuration remains ignored by Git. No blockers.

## 06A.1 · P1 audit fixes complete · 2026-12-26

Reproduced all three findings from the read-only audit of `812c684` before fixing them. The regression cases are in `tests/workspace.test.ts` and `tests/browser/workspace.test.ts`. Updated the [local file guidance](../README.md#local-files-and-stale-decisions).

- **Imports** (`1a547fd`). `File.text()` replaced different malformed bytes with identical characters. `web/input.ts` now decodes bytes with fatal UTF-8 validation before parsing all three file types. Tests distinguish read, encoding, syntax and schema errors, preserve open work on failure and accept a BOM, multilingual text, emoji and literal U+FFFD.
- **Editing** (`1e3f7b2`). The textarea converted CRLF to LF outside the edit. `web/Dialogs.tsx` and `web/input.ts` now apply edits to the exact source using the caret and unchanged text. Tests cover repeated lines, mixed endings, insertions, deletions, unchanged submissions, stored length and JSON round trips. Appending text preserves an exact multiline quote. Editing the quote produces a mismatch.
- **Saving** (`0a20849`). A download click used to clear the exit warning even when the browser denied the file. `web/App.tsx`, `web/ReviewControls.tsx`, `web/ActionMenu.tsx`, `web/controls.css` and `web/styles.css` now offer **I saved the file** for the requested revision. Tests cover denial, failure, dismissal, stale confirmations, later edits, Markdown, focus, reset and replacement. The reviewer must verify the file on disk. Browsers can suppress exit prompts.

### Verification

- Node 24.12.0 passed `npm run check` (both TypeScript checks and 58 tests) and `npm run test:browser` (22 Chromium tests). All 66 previous cases remain, with the save assertion corrected and 14 cases added.
- `npm run demo` passed all three scenarios. Both live MCP results matched Prompt 05B, including the JSON fallbacks and required semantic review. The shared core, MCP contracts and version 1 file format are unchanged.
- `npm run build` passed with the two existing Lucide directive warnings. Tested the loopback production build in Chromium, Firefox and WebKit at 1440 and 390 pixels, plus confirmation controls at 320 pixels. Imports, exact editing, downloads, resume and focus passed without console errors, unexpected network requests or horizontal overflow. Denied downloads retained protection in all three engines. Chromium also displayed the actual reload prompt.

## Remaining milestones

- [ ] **Next · Prompt 06A.2**. P2 findings cover slow large diffs and issue lists, and the mobile search shortcut opening a second dialog. P3 findings cover the outdated README milestone and the two optional packages reported as extraneous (`@emnapi/wasi-threads` and `tslib`).
- [ ] 06 · Validate the release from a clean copy and add CI.

For each completed milestone record date, changed files, actual commands and results, blockers and the next prompt number.
