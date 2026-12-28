# SpecReplay build log

## 01 · Local verification complete

- Git root verified as the specreplay-mcp project folder. The initial files were uncommitted at this stage.
- Node 24.12.0 passed the TypeScript check and nine tests, including a real MCP client and server over stdio.
- The original demo and the 24-to-12-hour replay completed with `audit_trace`.
- The editor connection remains unverified. Local terminal results cover the SDK client.

## 02 · Change-impact analysis complete · 2026-12-25

- Added `reviewChanges` and the read-only `review_changes` tool. The comparison indexes complete source text by ID, groups affected specs and tests by rule and preserves each citation's status before and after the edit.
- Changed `src/audit.ts`, `src/review.ts`, `src/server.ts`, `scripts/demo.ts`, `tests/review.test.ts`, `tests/server.test.ts`, `README.md` and `docs/PROGRESS.md`. Both synthetic fixtures and the dependency lockfile are unchanged.
- `node --version` returned `v24.12.0`. `npm run check` passed strict TypeScript and all 24 tests (21 unit, 3 real stdio). A separate TypeScript check of the two core modules with ES2023 and DOM libraries and no ambient Node types also passed.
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

- The first checkpoint, `53863e0`, contains the completed work from Prompts 01 and 02. GitHub confirmed `Thejas663` as author and committer. Local `main` tracked `origin/main` in [Thejas663/specreplay](https://github.com/Thejas663/specreplay), then private.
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

- Added pair-level decisions and optional notes (`a3337f1`, now in [decisions.ts](../src/decisions.ts)). Each affected requirement–artifact pair counts once across the workspace. Pending and Needs clarification are unresolved. Clarification counts as reviewed, and Update needed tracks follow-up work. A reviewer can mark an item Still valid without changing its evidence status.
- Added review files, reports and shared JSON reading in `web/input.ts` (`5df7e41`). The export modules now live in [reviewFile.ts](../src/reviewFile.ts) and [report.ts](../src/report.ts). Version 1 saves the name, both input snapshots, decisions, notes and the text and citations each decision used. Resume validates the file and runs both engines again. The Markdown report includes all affected pairs, reasons, quotes, historical problems, unresolved items and follow-up actions regardless of filters.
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

Reproduced all three findings from the read-only audit of `812c684` before fixing them. The regression cases are in `tests/workspace.test.ts` and `tests/browser/workspace.test.ts`. Updated the [local file guidance](WORKSPACE.md#local-files-and-stale-decisions).

- **Imports** (`1a547fd`). `File.text()` replaced different malformed bytes with identical characters. `web/input.ts` now decodes bytes with fatal UTF-8 validation before parsing all three file types. Tests distinguish read, encoding, syntax and schema errors, preserve open work on failure and accept a BOM, multilingual text, emoji and literal U+FFFD.
- **Editing** (`1e3f7b2`). The textarea converted CRLF to LF outside the edit. `web/Dialogs.tsx` and `web/input.ts` now apply edits to the exact source using the caret and unchanged text. Tests cover repeated lines, mixed endings, insertions, deletions, unchanged submissions, stored length and JSON round trips. Appending text preserves an exact multiline quote. Editing the quote produces a mismatch.
- **Saving** (`0a20849`). A download click used to clear the exit warning even when the browser denied the file. `web/App.tsx`, `web/ReviewControls.tsx`, `web/ActionMenu.tsx`, `web/controls.css` and `web/styles.css` now offer **I saved the file** for the requested revision. Tests cover denial, failure, dismissal, stale confirmations, later edits, Markdown, focus, reset and replacement. The reviewer must verify the file on disk. Browsers can suppress exit prompts.

### Verification

- Node 24.12.0 passed `npm run check` (both TypeScript checks and 58 tests) and `npm run test:browser` (22 Chromium tests). All 66 previous cases remain, with the save assertion corrected and 14 cases added.
- `npm run demo` passed all three scenarios. Both live MCP results matched Prompt 05B, including the JSON fallbacks and required semantic review. The shared core, MCP contracts and version 1 file format are unchanged.
- `npm run build` passed with the two existing Lucide directive warnings. Tested the loopback production build in Chromium, Firefox and WebKit at 1440 and 390 pixels, plus confirmation controls at 320 pixels. Imports, exact editing, downloads, resume and focus passed without console errors, unexpected network requests or horizontal overflow. Denied downloads retained protection in all three engines. Chromium also displayed the actual reload prompt.

## 06A.2 · Performance, accessibility and repository hygiene complete · 2026-12-26

Started at `1e37dd5` with 80 passing tests. Added a synthetic [benchmark harness](../scripts/benchmark.ts) in `45b6c8e` and measured the unmodified application before changing the browser code. The [performance report](PERFORMANCE.md) gives all medians, p95 values, input sizes, trade-offs and reproduction steps.

- **Requirement diffs** (`1f53c2a`). Unbounded word comparison spent 1,342.56 ms at the median on the 4,000-character punctuation replacement. `web/diff.ts` now limits the search to 256 token edits. `web/Review.tsx` shows both complete texts and an explanation when highlighting is too expensive. Median computation fell to 2.98 ms including fallback. Median browser selection time fell from 1,096.0 to 12.1 ms.
- **Existing issues** (`6f566c7`). Rendering every expanded citation cost 1,744.4 ms at the median in the paired browser benchmark. `web/workspace.ts` indexes rules and groups up to 40 issues per page, keeping each artifact's evidence together under its requirement. `web/Review.tsx` and `web/styles.css` provide keyboard and touch navigation. Median opening time fell to 11.5 ms. Exports include all pages and filtered entries.
- **Dialogs** (`9d842ae`). The search shortcut only knew about top-level overlays. Pressing `/` during Clear review opened a second mobile dialog with the same title ID. `web/App.tsx` now checks for any open dialog. `web/Dialogs.tsx` assigns unique IDs and focuses triggers before native modal activation, including WebKit taps. Applied this to `web/Requirements.tsx`, `web/Review.tsx` and `web/ReviewControls.tsx`. Escape preserves the decision and note, returns focus and makes search available again.
- **Dependencies** (`478cdb4`). The original checkout and a clean archive both showed `@emnapi/wasi-threads@2.2.0` and `tslib@2.9.1` as extraneous in `npm ls --all`. Running `npm explain` on each showed the threads package without an installed parent and its dependency on tslib. The original `npm ls --all --package-lock-only` failed with `ELSPROBLEMS`. Rolldown's optional `@rolldown/binding-wasm32-wasi@1.2.19` pinned two missing packages, `@emnapi/core` and `@emnapi/runtime`, both at `2.0.0-beta.2`. An isolated lockfile resolution with npm 11.20.0 restored them. Kept only those two optional records in `package-lock.json`. Existing versions and Linux bindings remain intact. No direct dependencies changed.
- **Documentation**. Updated the [README](../README.md) for current usage and verification, the [build guide](../BUILD_GUIDE.md) for milestone status and this log for the audit results.

### Verification

- In a disposable archive of `9d842ae` with the corrected lockfile, Node 24.12.0 and npm 11.6.2 on macOS arm64 passed `npm ci --ignore-scripts`. Both installed and lockfile-only trees passed with no extraneous packages or missing required dependencies. The lockfile stayed byte-identical. The existing checkout's old `node_modules` still reports the two extras. It was left intact. Linux execution remains unverified.
- Both the clean copy and working checkout passed `npm run check` (two strict TypeScript checks and 64 tests) and `npm run test:browser` (28 Chromium tests). All 80 previous cases remain. Six tests each were added to `tests/workspace.test.ts` and `tests/browser/workspace.test.ts`. They cover exact reconstruction, large replacements, additions and removals, ordered page boundaries, replacement, full exports, keyboard shortcuts and focus.
- `npm run demo` exercised `audit_trace` and `review_changes` over real stdio. The 12-hour replay changed T2's quote to a mismatch. In the tournament comparison only R2 changed and only T2 needed review, retaining an exact quote. T3's mismatch and T4's missing R9 remained separate. Semantic review is still required. The shared core, MCP contracts and version 1 format are unchanged.
- `npm run build` produced identical static files in both copies, with the two existing Lucide directive warnings. `node scripts/benchmark.ts` ran before and after the browser changes with three warm-ups and 25 measured runs per case.
- Verified the loopback production build in Chromium 151.0.7922.34, Firefox 153.0 and WebKit 26.5 at 1440 × 900, 768 × 1024, 390 × 844 and 320 × 680. Checked the tournament example, decisions, save protection, modal isolation, Escape and focus, complete replacement text, first and last issue pages, unknown references, View rule and complete JSON and Markdown downloads. No horizontal overflow, console errors, browser warnings or unexpected requests were observed in the final runs.

## 06B · Continuous integration complete · 2026-12-26

- Added [SpecReplay CI](../.github/workflows/ci.yml) in `728ad0c`. Pushes to `main`, pull requests targeting `main` and manual dispatch use one `ubuntu-latest` job with a 15-minute timeout. Superseded runs on the same ref are cancelled. The workflow grants read-only contents access and disables persisted checkout credentials.
- Verified the signed release commits and declared inputs for checkout v7.0.1 and setup-node v7.2.0. Both actions use full commit SHAs. Node follows `.nvmrc`. Only npm downloads are cached using `package-lock.json`. The application, dependencies and test assertions are unchanged.
- **Local macOS**. Validated the YAML, action inputs, triggers, job settings and command syntax. On Node 24.12.0, `npm run check` passed both TypeScript checks and all 64 unit and integration tests. `npm run demo` exercised `audit_trace` and `review_changes` over stdio. The existing installation was preserved.
- **Remote Linux**. GitHub discovered the workflow and [push run 51935773896](https://github.com/Thejas663/specreplay/actions/runs/51935773896) passed on `main` at `728ad0c` with Node 24.24.0 and npm 11.21.3. All nine steps passed, including `npm ci --ignore-scripts`, both TypeScript checks, the MCP demo, production build and Chromium installation with Linux dependencies. All 64 unit and integration tests and 28 browser tests passed, with zero failures or skips.
- Updated [BUILD_GUIDE.md](../BUILD_GUIDE.md) and this log. No blockers observed.

## 06C · Release candidate sign-off · 2026-12-26

**READY WITH DOCUMENTED NONBLOCKING LIMITATIONS** for local use. Verified source `a214c6a` on private `main`. No release-blocking defect was reproduced. The changes for this checkpoint are documentation only. Package `specreplay-mcp` remains private at `0.1.0`.

- **Integrity and installation** — Checked the tracked files and fresh production assets for accidental credentials, personal paths, private study data and unwanted output. No such material was found. Local MCP settings stayed ignored and untracked. On macOS arm64 with Node 24.12.0 and npm 11.6.2, a disposable `git archive HEAD` passed `npm ci --ignore-scripts`, `npm ls --all` and `npm ls --all --package-lock-only`. The lockfile was byte-identical afterward. The original installation was left intact.
- **Automated checks** — `npm run check` passed both TypeScript checks and 64 tests. `npm run test:browser` passed 28 Chromium tests. All 92 passed with zero failures, cancellations or skips. Coverage includes invalid UTF-8, mixed line endings, denied and unconfirmed downloads, revision-specific save confirmation, bounded diffs, pagination of 2,000 issues, modal isolation and complete exports. The [previous benchmark results](PERFORMANCE.md) still apply to the unchanged implementation.
- **Production workflow** — `npm run build` succeeded. Served the new `dist/` with Vite preview on loopback. Chromium 151.0.7922.34, Firefox 153.0 and WebKit 26.5 each passed at 1440 × 900, 390 × 844 and 320 × 680. The documented refund question and Needs clarification decision produced an exact 1,411-byte match to the [sample report](../examples/tournament-review.md). Verified the JSON download on disk, confirmed the save, reloaded and resumed both fields. Changing 24 to 12 hours cleared the stale decision and note and produced a quote mismatch. Restoring R2 left zero affected artifacts and two historical issues. Keyboard navigation, Escape, focus return and exit protection passed. No horizontal overflow, console errors or unexpected external requests were observed.
- **Clean stdio** — `npm run demo` and the integration tests discovered and invoked both tools. Invalid inputs were rejected. A separate SDK client check captured only JSON-RPC replies on stdout. Structured results matched the JSON text fallbacks and both required semantic review.
- **Live editor** — Called the registered `audit_trace` and `review_changes` tools with the committed cricket and tournament examples. Results matched the clean client. Only R2 changed and only T2 needed review, with an exact quote before and after. T3 retained its mismatch and T4 its unknown R9 reference.
- **Developer documentation** — Verified the [README](../README.md) quick start, configuration snippet targets, screenshots, local links and referenced modules. Added [architecture and data flow](ARCHITECTURE.md) and rendered its Mermaid diagram locally. The [build guide](../BUILD_GUIDE.md) records this checkpoint.

The two Lucide directive warnings remain visible. Browser exit prompts and disk writes cannot be guaranteed. Reviews require explicit local saves and exported files contain plain text. Only explicit citations are traced. A person must assess meaning and coverage. The example is synthetic and provides no study results.

## 07A · Local CLI complete · 2026-12-26

- Moved comparison, decisions, report generation and version 1 review files into the [shared core](ARCHITECTURE.md) in `574c809`. The browser keeps its own rendering and filtering. Both MCP contracts and the synthetic fixtures are unchanged.
- Added [audit and review commands](CLI.md) in `a579d70` with strict UTF-8 and schema validation, protected file output and 18 child-process tests. Default findings exit 0. With `--fail-on-review`, affected pairs exit 1 after output. Argument, validation and operational errors exit 2. Historical issues alone do not trigger the policy.
- Added the Chromium interoperability test in `4d2303f`. It generates a CLI review, resumes it in the existing workspace, checks the tournament findings and exports a human decision and note.
- Verified the source at `4d2303f` in a clean Git archive on macOS arm64 with Node 24.12.0 and npm 11.6.2. `npm ci --ignore-scripts` and both dependency tree checks passed with an unchanged lockfile. `npm run check` passed both TypeScript checks and 82 tests. `npm run test:browser` passed 29 Chromium tests. All 92 previous tests remain. The total is 111, with no failures or skips.
- Ran all 11 documented npm CLI examples. Both registered editor tools matched the CLI JSON and their text fallbacks. `npm run demo` verified the real stdio tools. `npm run build` passed with the two existing Lucide warnings. The production module graph contained no Node built-ins, CLI or MCP server modules.
- Chromium, Firefox and WebKit resumed the default-policy CLI file on desktop and the policy-triggered file on mobile in the production build. Only R2 changed and only T2 needed review with an exact quote. T3 and T4 remained historical. A human decision and note survived JSON export and resume. Markdown matched the sample with the selected title.
- At the owner's request, changed [Thejas663/specreplay](https://github.com/Thejas663/specreplay) to public after checking the history and existing workflow logs. Confirmed anonymous access. Local editor configurations remain ignored. The npm package remains private and unpublished.

At the end of 07A, the CLI supported local reviews only. It follows explicit evidence links and requires independent semantic review.

## 07B · Automated requirement review implemented · 2026-12-27

- Added the [tracked synthetic trace](../traces/cricket.json) and Git adapter in `ac3b97f`, [bounded summaries and full pending reviews](CLI.md#git-comparison) in `09f01e3`, the [PR workflow](../.github/workflows/specreplay-review.yml) in `e2a396c` and merge and browser regressions in `5e3a7cf`. Original examples, dependencies and standard CI remain unchanged.
- Verified [the workflow contract](PR_REVIEW.md) with actionlint 1.7.12, YAML parsing and Bash syntax checks. Ran the actual shell steps against synthetic merge commits in a disposable shallow checkout. Unrelated changes skipped setup. A mismatched event base failed. The trusted base supplied the runtime and reviewer even when proposed scripts changed. Malformed and deleted traces exited 2 with failure summaries.
- The job and local `review:git` summaries matched byte for byte. Only R2 changed and only T2 needed review. The tournament exception preserved the exact quote. A 12-hour policy produced a mismatch. T3 and T4 stayed historical. The large regression case preserved all 2,000 citations in the resumable inputs.
- A clean Git archive of `5e3a7cf` passed `npm ci --ignore-scripts`, both dependency tree checks, `npm run check`, `npm run test:browser`, `npm run demo` and `npm run build` with Node 24.12.0 and npm 11.6.2 on macOS arm64. The lockfile stayed unchanged. All 111 previous tests and 17 new tests passed, totaling 98 Node and 30 Chromium tests. Both registered MCP tools matched the original CLI JSON and their text fallbacks.
- Chromium, Firefox and WebKit resumed both Git-generated files on the clean production build. Each retained one Pending pair, both historical issues and the complete inputs on export. Chromium also verified the reviewer decision and note in the automated suite. The production module graph contained no Node, Git, CLI or MCP modules. The two existing Lucide build warnings remain.
- [Standard Ubuntu CI](https://github.com/Thejas663/specreplay/actions/runs/51993497980) passed on pushed commit `5e3a7cf` with Node 24.24.0 and npm 11.21.3. All 128 tests passed with zero skips, along with both TypeScript checks, the stdio demo and production build. GitHub registered the separate PR workflow as active. No PR was created during 07B.

## 07C · Live GitHub demonstration · 2026-12-27

- Opened [draft PR #1](https://github.com/Thejas663/specreplay/pull/1) from `demo/tournament-cancellation-policy`. [Commit ad39e85](https://github.com/Thejas663/specreplay/commit/ad39e85cd68953f1fe07c51ed0a8e6456e875656) adds one sentence to R2 in `traces/cricket.json`. All other requirements, artifacts and citations remain intact. The draft is intended to stay open and unmerged.
- In an isolated worktree, `npm ci --ignore-scripts`, `npm run check`, `npm run demo`, `npm run build` and `npm run test:browser` passed on Node 24.12.0. The build retained the two existing Lucide warnings. [PR CI](https://github.com/Thejas663/specreplay/actions/runs/51995651773) passed both TypeScript checks, 98 Node tests, the MCP demo, the build and 30 Chromium tests on Ubuntu. No tests failed or skipped.
- [Requirement Review](https://github.com/Thejas663/specreplay/actions/runs/51995651815) checked out the trusted base, fetched the merge, installed locked dependencies and ran **Review committed requirements**. The step succeeded with output directed to `GITHUB_STEP_SUMMARY`. The failure step was skipped.
- Fetched `refs/pull/1/merge` and verified merge `fe51420e98a46abc78f5d7b3126e48c13d85cca1` had base `3773c71b60b585bda6c537fee844c18715bbccd1` and head `ad39e85cd68953f1fe07c51ed0a8e6456e875656` as parents. The workflow logs matched these revisions. Both base-to-head and base-to-merge `review:git` comparisons exited 0 and produced identical version 1 JSON.
- The [local replay](PR_REVIEW.md#tournament-demonstration) found one pending pair, R2/T2, and zero affected specifications. T2 kept an exact quote. T3's mismatch and T4's unknown reference stayed historical. Semantic review is required. The production workspace in Chromium, Firefox and WebKit imported the merge review, exported a decision and note, then restored both on re-import.
- **Closed 2026-12-28.** The repository owner supplied an authentic screenshot of the published summary for [run 51995651815](https://github.com/Thejas663/specreplay/actions/runs/51995651815). Visual comparison with the independent CLI replay confirmed all three tables, both revision IDs, counts, before and after citation statuses, historical issues and the semantic review warning. Verification relied on the owner-supplied screenshot. The agent had no direct browser access to the published summary. The screenshot remains outside the repository.

## 08A · First-visit clarity · 2026-12-28

- Inspected the running workspace before editing. The original hint sat below the decision and described the whole requirement, even when a filter hid some evidence. At 390 × 844 the decision was partly below the fold. The header did not identify the built-in data.
- In `3f63294`, [App](../web/App.tsx) labels the example and links to [draft PR #1](https://github.com/Thejas663/specreplay/pull/1). [Review](../web/Review.tsx) places a [citation explanation](../web/workspace.ts) beside each affected test or specification. Only the untouched example asks about tournament refunds. Imports, resumed reviews and proposal edits receive no example question. Decisions and notes start empty.
- [Review controls](../web/ReviewControls.tsx) distinguish reviewed pairs from unresolved questions and follow-up updates. The [workspace](../web/styles.css) and [control styles](../web/controls.css) keep the initial decision visible at 390 × 844. A 320 × 844 screen still needs a short vertical scroll. Keyboard users can skip to the review and clear an empty type filter without losing focus.
- On Node 24.12.0, `npm run check` passed both TypeScript checks and 103 Node tests. `npm run test:browser` passed 36 Chromium tests. Five new [unit tests](../tests/workspace.test.ts) and six [browser tests](../tests/browser/workspace.test.ts) cover surviving, lost, repaired and mixed quotes, removals, example identity, decisions, empty states and navigation. `npm run demo` verified both stdio tools. `npm run build` passed with the two existing Lucide warnings.
- Tested the production build on loopback in Chromium, Firefox and WebKit at 1440, 1024, 768, 390 and 320 px. All 15 combinations passed keyboard navigation, filter recovery, clarification, update, JSON export, explicit save confirmation and matching-input import checks. WebKit used Option-Tab for full keyboard navigation on macOS. No horizontal overflow, console errors or unexpected external requests were observed.
- [Ubuntu CI for 3f63294](https://github.com/Thejas663/specreplay/actions/runs/52281893650) passed both TypeScript checks, all 139 tests with no skips, the stdio demo and the build. No release blocker remains for this milestone.

The Chromium captures use the synthetic example. For the completed review, Playwright selected **Update needed** and entered a note through the workspace controls. Mobile uses 390 × 844 for the comparison and 390 × 1040 to show the entire note.

| Workspace | Before | Initial review | Completed review |
| --- | --- | --- | --- |
| Desktop | [Original](screenshots/08a/before_desktop.png) | [Pending](screenshots/08a/initial_desktop.png) | [Update needed](screenshots/08a/completed_desktop.png) |
| Mobile | [Original](screenshots/08a/before_mobile.png) | [Pending](screenshots/08a/initial_mobile.png) | [Update needed](screenshots/08a/completed_mobile.png) |

## 08B · Production readiness · 2026-12-28

- Reproduced the failure at `497834c` by serving the root build only at `/specreplay/`. Chromium received HTTP 200 for the document but remained on “Loading comparison…”. The script and stylesheet returned 404. Direct checks of the favicon and seven font references also returned 404.
- In [`5afdb00`](https://github.com/Thejas663/specreplay/actions/runs/52291245301), [review progress](../web/ReviewControls.tsx) and [mobile styles](../web/controls.css) keep outstanding updates visible alongside completion. The [example question](../web/Review.tsx) distinguishes T2's refund expectation from R2's actual text. [Chromium regressions](../tests/browser/workspace.test.ts) cover the question and the count with T2 collapsed at 390 and 320 px.
- In `6029f42`, added a [dedicated Vite configuration](../vite.pages.config.ts), npm commands, [metadata](../index.html), [artifact and browser checks](../tests/pages/site.test.ts) and [read-only CI steps](../.github/workflows/ci.yml). On the restricted server all ten asset references under `/specreplay/assets/` returned 200. Requests to `/` and all ten `/assets/` equivalents returned 404. Root development and the `dist/` build remain available.
- Local Node 24.12.0 and [Ubuntu CI on Node 24.24.0](https://github.com/Thejas663/specreplay/actions/runs/52292129619) passed `npm run check` (both TypeScript checks and 103 tests), `npm run test:browser` (37), `npm run demo` (both stdio tools), `npm run build`, `npm run build:pages` and `npm run test:pages` (2). All 142 tests passed without skips. Both builds retain the two [Lucide warnings](DEPLOYMENT.md#known-limitations).
- Exercised the actual Pages output on loopback in Chromium 151, Firefox 153 and WebKit 26.5 at 1440, 1024, 768, 390 and 320 px. All 15 combinations passed load, refresh, keyboard navigation, imports, decisions and notes, Markdown export, JSON confirmation and resume, the 24-to-12-hour edit, stale-decision clearing and reset. No horizontal overflow, console errors, unexpected external requests or network activity during local review and file handling were observed.
- The 11 local output files totaled 614,533 bytes. The script used 368,088 bytes, CSS 26,028, seven Inter fonts 218,840, HTML 1,257 and the SVG 320. A Vite in-memory build matched the files byte for byte. Its module graph included the browser workspace, shared core, browser dependencies and only the synthetic cricket and tournament JSON inputs. Inspection found no Node built-ins, MCP server, CLI, credentials, machine paths, private files, source maps or research material. The npm package remains private.
- Captured the [desktop workspace](screenshots/08b/initial_desktop.png), [mobile workspace](screenshots/08b/initial_mobile.png) and [mobile follow-up](screenshots/08b/follow_up_mobile.png) in Chromium on the local Pages path. [Draft PR #1](https://github.com/Thejas663/specreplay/pull/1) remains open and unmerged. GitHub reported Pages disabled. [Hosting and rollback](DEPLOYMENT.md) are planned. No deployment was attempted.

## 09A · Public deployment · 2026-12-28

- [Deployment run 52296599034](https://github.com/Thejas663/specreplay/actions/runs/52296599034) published [`e2f72ea51af7af2f183137ae2edd4cdb6eb9482c`](https://github.com/Thejas663/specreplay/commit/e2f72ea51af7af2f183137ae2edd4cdb6eb9482c) to [the public workspace](https://thejas663.github.io/specreplay/). GitHub reported a successful deployment in the `github-pages` environment with HTTPS enforced. Only the `main` branch can deploy.
- Reproduced the ignored 841,395-byte development bundle with `NODE_ENV=development`. The JavaScript matched after accounting for seven embedded checkout paths. The [Pages config](../vite.pages.config.ts) now sets production explicitly and skips local environment files. The [new regression](../tests/pages/site.test.ts) rejected the old build. Rebuilding with either inherited environment produced the same clean production bytes.
- Verified the [manual workflow](../.github/workflows/deploy-pages.yml) with actionlint 1.7.12, YAML and permission checks, and all four official release pins. A clean Git archive with the changes, [standard CI](https://github.com/Thejas663/specreplay/actions/runs/52296176382) and the deployment build passed `npm ci --ignore-scripts`, `npm run check` (103 tests), `npm run demo`, `npm run build`, `npm run build:pages`, `npm run test:browser` (37) and `npm run test:pages` (3). All 143 tests passed with no skips.
- Compared the independent production build, GitHub artifact `18050796377` and all 11 public HTTPS responses. The HTML, JavaScript, CSS, favicon and seven font files matched byte for byte, totaling 614,533 bytes. Each public file returned HTTP 200 with the expected content type. No bundle size or hash is hardcoded in the checks.
- Fresh signed-out Chromium 151, Firefox 153 and WebKit 26.5 contexts passed at 1440, 1024, 768, 390 and 320 px. Verified load and refresh, keyboard access, R2/T2's exact quote and explanation, T3's mismatch, T4's unknown requirement, synthetic imports, decisions, notes, visible mobile follow-up, Markdown export, JSON confirmation and resume, stale-decision clearing after a 24-to-12-hour edit and reset. No console errors, horizontal overflow, unexpected requests or review-data uploads were observed. The demo link opened [draft PR #1](https://github.com/Thejas663/specreplay/pull/1) in a new tab with HTTP 200. It remains open and unmerged.
- Captured the live [desktop](screenshots/09a/desktop.png), [mobile](screenshots/09a/mobile.png) and [mobile review with a synthetic note](screenshots/09a/mobile_follow_up.png) in Chromium. See [redeployment, rollback and known limitations](DEPLOYMENT.md). No deployment blocker remains.

## 09B · Repository presentation and first release · 2026-12-29

- Reorganized the [overview](../README.md) around the live tournament example. The [workspace guide](WORKSPACE.md), [MCP contracts](MCP.md), [CLI examples](CLI.md) and [PR review guide](PR_REVIEW.md) retain the detailed instructions. Updated the public repository description, website and 12 topics.
- Captured a 38-second silent walkthrough in Chromium on the deployed site with synthetic data. It shows the surviving quote, clarification and note, the 24-to-12-hour edit, the warning, T2 returning to Pending and the two historical issues. FFmpeg decoded the complete H.264 file and Chromium played all 950 frames without drops. The [1280 × 640 preview](assets/social-preview.png) uses the original mark and a capture of the live comparison.
- A clean Git archive on Node 24.12.0 passed `npm ci --ignore-scripts`, `npm run check` (103), `npm run demo` (both stdio tools), `npm run build`, `npm run build:pages`, `npm run test:browser` (37) and `npm run test:pages` (3). All 143 tests passed without skips. Both builds retain the two [Lucide warnings](DEPLOYMENT.md#known-limitations). Verified local startup, CLI audit, comparison, saved review creation and configuration output. Only documentation and images changed.
- [Ubuntu CI](https://github.com/Thejas663/specreplay/actions/runs/52361017652) passed on `81117da`. The first rendered README check showed the desktop image shrinking to 324 px on phones. The clickable preview now pairs a [live capture at GitHub column width](assets/workspace.png) with the [mobile view](screenshots/09a/mobile.png).

- Published the first [GitHub release](https://github.com/Thejas663/specreplay/releases/tag/v0.1.0) after a fresh archive and [Ubuntu CI](https://github.com/Thejas663/specreplay/actions/runs/52361523304) passed all six verification commands and 143 tests on [`6d76dba`](https://github.com/Thejas663/specreplay/commit/6d76dbab047c04190ed12b180cc3938e6554977f). The annotated `v0.1.0` tag resolves to that commit. Verified the published notes and downloaded the [806,729-byte MP4](https://github.com/Thejas663/specreplay/releases/download/v0.1.0/specreplay-demo.mp4) anonymously from the README. The file matched the original byte for byte and decoded in full.
- Inspected the rendered GitHub README in signed-out Chromium at 1440 and 390 px. Both loaded the intended screenshot and CI badge without horizontal overflow. All 17 previous anchors remained available. Verified 25 distinct link destinations, including seven documentation fragments, and compared five public PNGs with the tagged files. The [demo PR](https://github.com/Thejas663/specreplay/pull/1) remained open and unmerged. Pages still served `e2f72ea` and the npm package remained private.
- GitHub reported no custom social preview. An authenticated browser was unavailable for the upload. In repository **Settings → General → Social preview → Edit → Upload an image**, choose [social-preview.png](assets/social-preview.png) (132,106 bytes).

## Remaining milestones

Prompt 09B is complete apart from the manual social preview upload. No subsequent prompt has been assigned.

For each completed milestone record date, changed files, actual commands and results, blockers and the next prompt number.
