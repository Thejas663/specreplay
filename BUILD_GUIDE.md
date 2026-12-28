# SpecReplay · implementation prompts

Build a developer tool that answers one question after a requirement changes. Which generated tests and specifications should a reviewer revisit, and why?

**Prompt 09B shipped [SpecReplay v0.1.0](https://github.com/Thejas663/specreplay/releases/tag/v0.1.0).** The [public workspace](https://thejas663.github.io/specreplay/) is live. See [deployment and rollback](docs/DEPLOYMENT.md). Keep the folder, package name and MCP server identifier stable.

| Milestone | Ship when |
| --- | --- |
| 01 · Local verification | Complete. Nine tests passed and the local demo ran twice against different rule snapshots. |
| 02 · Impact analysis | Complete. All 24 tests passed. The tournament edit flags T2 even though its quote survives. |
| 03 · Review workspace | Complete. The browser supports local import, proposed edits, word diffs and linked evidence. Desktop and mobile checks passed. |
| 04 · Decisions and export | Complete. Reviewers can record decisions, resume local JSON files and export a Markdown report. Stale decisions return to Pending. |
| 05 · Editor connection | Complete. Both registered tools ran in Codex and matched the browser example. |
| 06A · Release audit and fixes | Complete through 06A.2. A fresh installation passed 92 tests, the stdio demo and the production build. |
| 06B · Continuous integration | Complete. [SpecReplay CI](https://github.com/Thejas663/specreplay/actions/runs/51935773896) passed all 92 tests, the stdio demo and the production build on Ubuntu. |
| 06C · Release candidate verification | Complete. The clean install, 92 tests, production browser workflows and both MCP connections passed. |
| 07A · Local CLI | Complete. The CLI audits traces, compares requirements and prepares pending reviews for the browser. All 111 local tests passed. |
| 07B · Automated requirement review | Implemented and verified locally with 128 passing tests. |
| 07C · Live demonstration | Complete. Both workflows passed on [draft PR #1](https://github.com/Thejas663/specreplay/pull/1). The owner's screenshot of the published summary matched the CLI replay. |
| 08A · First-visit clarity | Complete. The workspace explains each affected pair beside the decision. All 139 tests passed. |
| 08B · Production readiness | Complete. All 142 tests passed. The project-path build is verified for a future deployment. |
| 09A · Public deployment | Complete. All 143 tests passed. The public files matched the deployment artifact and three browser engines passed the live checks. |
| 09B · Repository presentation and release | Published `v0.1.0` at `6d76dba` with the verified 38-second walkthrough. All 143 tests passed locally and in [Ubuntu CI](https://github.com/Thejas663/specreplay/actions/runs/52361523304). |

The first usable product is 02–04. Keep raw study runs, model comparisons and scoring in the research workflow. The product can review exported inputs from either workflow.

## Shipping each milestone

Follow the [Git workflow in AGENTS.md](AGENTS.md#git-workflow) for every implementation prompt, including recovery work.

1. Verify the project root and inspect existing changes. Preserve unrelated work, including staged changes. Never commit secrets, credentials, private research data or experiment outputs.
2. Use Conventional Commits and separate meaningful completed changes where practical. Before each commit, run relevant checks, inspect the staged diff and check it for whitespace errors.
3. Commit and push completed, verified milestones to the public `Thejas663/specreplay` repository. Confirm the branch on GitHub contains the expected commits. Include the commit hashes and push status in every implementation report, with any blocker if a step could not finish.

Never force push, rewrite history, delete branches or change repository visibility without explicit permission. Deployment requires a separate request.

## Prompt 02 · Build change-impact analysis

```text
Read AGENTS.md and docs/PROGRESS.md. Implement the full change-impact feature in this repository now. Use Node 24 for this session. Preserve audit_trace and the current demo.

Add a pure reviewChanges function and a read-only review_changes MCP tool. Reuse the existing Zod schemas. Accept {previous: <complete trace>, nextRequirements: <array of requirements>}. Validate unique IDs per snapshot and allow an empty next snapshot. Do not mutate inputs.

Compare full source text by stable ID. Classify added, removed, changed and unchanged IDs. Ignore array reordering. For each changed or removed rule include the old and new text, affected specification and test IDs, and a reason. Deduplicate affected IDs per rule. Preserve broken old citations as separate findings. A surviving quote can still require review. Avoid inferring that a test failed. Return deterministic structured data and a matching text fallback.

Use examples/cricket.json and examples/tournament-requirements.json as a regression pair. Only R2 changes. T2 must be flagged for review while its quote remains exact. T4's old R9 reference is a separate issue. T1 and T3 are unaffected by the edit.

Add focused tests for that pair, a changed number, removals, additions, empty next input, reordering, duplicate IDs, repeated citations and invalid old links. Test discovery and invocation over real stdio. Show both the original replay and the tournament case in npm run demo.

Run npm run check and npm run demo, fix regressions, and update README.md and docs/PROGRESS.md. Return the outcome, changed files, test totals and any blockers in under 150 words. Leave editor settings alone.
```

## Prompt 03 · Build the browser workspace

```text
Implement the SpecReplay browser review workspace in this repository. Read AGENTS.md, docs/PROGRESS.md, src/audit.ts, src/review.ts and both example files. Complete the implementation, run it and fix issues in scope. Work only on Prompt 03.

PRODUCT
Open directly on a populated comparison using examples/cricket.json as previous and examples/tournament-requirements.json as nextRequirements. Select R2 by default. The first screen should answer three questions at a glance. What changed? Which test needs review? Does its evidence still match?

DESIGN
Build a compact developer review surface. Use a restrained light theme, charcoal text, thin neutral borders, one deep teal accent for selection and actions, and warm amber for review. Use a readable sans-serif and monospace for IDs. Keep statuses legible without relying on colour. Avoid marketing sections, decorative cards, invented activity and placeholder actions.

Use a slim top bar with SpecReplay, the current dataset name, Import JSON and Reset example. Below it, place a searchable requirement list on the left with All and Changed filters. Include added and removed rules in the changed filter. Let users switch between Change review and Existing issues with real counts. The main pane shows the selected ID, a side-by-side Previous / Proposed text diff, Edit action and linked tests and specifications below. Highlight the actual inserted and deleted words. Make repeated phrases, punctuation, whitespace-only edits and long text readable. On narrow screens stack the diff and make the list easy to reopen. Include visible keyboard focus, accessible labels and working Escape / focus return for any dialogs.

BEHAVIOUR
- Use the shared reviewChanges({ previous, nextRequirements }) result as the source of truth. Reuse auditTrace and quoteStatus only where needed. Keep display diff logic separate from impact classification.
- Show distinct statuses for review and quotation. In the initial view highlight only the added tournament exception. Show T2 as Needs review and Quote still matches. Show the test text and its original citation. Never imply semantic correctness, automatically declare failures or invent AI findings.
- Resolve each citation through artifactId and the zero-based evidenceIndex into previous.artifacts. Group multiple links under one artifact per requirement and keep all quotes accessible. Count distinct affected artifact IDs globally. Keep the two original citation problems, T3 and T4, under Existing issues. Display them as previous findings even if subsequently repaired.
- Let users add, edit, remove and restore proposed rules. Preserve the original trace. Use explicit Apply and Cancel actions and recompute the result immediately on Apply. Keep selection valid when filters or snapshots change. Support empty proposals, no changes, uncited changes, unknown sources and removed rules with null newText.
- Import a previous trace object and a proposed requirements array from local JSON files. Validate the pair atomically with the shared schemas. Show actionable field errors, retain the last valid comparison on failure and render all imported strings as text. Restore the original tournament example with Reset example. Avoid losing unsaved edits silently.
- Keep all processing in the browser. Defer reviewer verdicts, persistence and export to Prompt 04.

ENGINEERING
Use React, TypeScript, Vite and the existing npm lockfile. Use Node 24 for this session. Keep browser-specific files and type checking separate from the existing Node entry points. Reuse the existing core without changing either MCP contract. Keep Node built-ins, MCP packages and server code out of the browser bundle. Use minimal dependencies, no backend, no API key, no external data service. Add npm run dev and npm run build. Include browser type checking and focused regression tests in npm run check. Preserve npm start, npm run demo and npm run config.

VERIFY
Run npm run check, npm run demo and npm run build. Keep the 24 existing tests passing. Exercise the following scenarios with the real UI where possible.
1. Tournament example: R2 changes, only T2 needs review, exact quote persists, two pre-existing issues.
2. Replace R2 with the original sentence using 12 instead of 24 hours. T2's quote now mismatches.
3. Restore the exact original R2 text. Zero changed rules, zero affected artifacts, two existing issues.
4. Import a duplicate ID or malformed JSON. The old comparison stays usable.
5. Import an empty proposed array. Every original requirement is removed without a rendering error.
6. Reset the example. Check search, keyboard navigation, desktop around 1440 px and mobile around 390 px. Fix clipping, overflow, unreadable diffs and console errors.

Start the local dev server on loopback and verify its URL. Capture desktop and mobile screenshots if browser access is available. If a check cannot run, state exactly which check remains unverified. Update README.md and docs/PROGRESS.md with actual results and set the next milestone to Prompt 04 only after this scope passes. Leave editor settings alone. Return a concise summary, running URL, test and build results, screenshots if available and blockers.
```

## Prompt 04 · Complete a real review

```text
Implement human review decisions in the existing SpecReplay workspace. Allow a reviewer to mark each affected item Pending, Still valid, Update needed or Needs clarification, with a short optional note. Keep machine evidence status visible separately. Group decisions by rule and artifact. Invalidate a previous decision if its source, new rule, artifact text or citation changes. Preserve unrelated decisions. Show a clear warning before discarding unsaved decisions.

Add a downloadable Markdown pull-request summary containing the rule diff, affected items, reasons, original broken citations, decisions, notes and unresolved count. Escape special characters and keep all imported text inert. Add a versioned JSON review export and re-import for resuming a local review. Reject malformed or incompatible state without losing the open review.

Test a saved decision, stale decision invalidation, a round trip, empty results, duplicate links, and text containing HTML and Markdown delimiters. Verify the exported summary against the tournament example. Run all checks, demo and build. Update README.md and docs/PROGRESS.md. Report the completed flow, tests and blockers.
```

## Prompt 05 · Verify the editor connection

```text
Use Node 24 for this session. Run npm run config and verify the absolute executable and server paths. Use the generated Codex TOML block. Merge only the specreplay entry into the project-local .codex/config.toml, preserving all unrelated settings. Ensure this local file is ignored by Git. Leave global settings and the native Antigravity agent configuration alone. If writing is restricted, return the exact block and destination for manual setup. Report the configuration status and any restart needed.
```

### Prompt 05B · Verify the registered tools

After restarting the extension in this project, use a fresh Codex session for the live check.

```text
Invoke the registered specreplay MCP tools. Send examples/cricket.json to audit_trace. Then send that same trace as previous and examples/tournament-requirements.json as nextRequirements to review_changes. Compare the actual findings with the browser example. Return the tool names, affected IDs, citation status and any discrepancy. If either tool is unavailable, give the exact connection error. Only mark the live integration verified in docs/PROGRESS.md after both tool calls succeed.
```

**Verified on 2026-12-26.** The live `audit_trace` and `review_changes` calls agreed with the browser. Only R2 changed. Only T2 needed review, with `exact_quote` before and after. T3 → R3 retained `quote_mismatch` and T4 → R9 retained `unknown_requirement`. Both tools returned `semanticReview: "required"`. See the [verification log](docs/PROGRESS.md#05b--live-codex-mcp-verification-complete--2026-12-26).

## Prompt 06 · Original release plan

The work was split after the independent audit. Prompt 06A.1 fixed import, editing and save protection. Prompt 06A.2 addressed performance, keyboard access, the optional dependency graph and documentation. See the [verification log](docs/PROGRESS.md) and [benchmarks](docs/PERFORMANCE.md). The following block records the original scope.

```text
Review the actual repository as a release candidate. Verify the Git root matches the project before inspecting status. Check for accidental private data, tokens or local paths without printing sensitive content. Make a disposable clean copy of the intended source files outside the working tree. Install from the lockfile with Node 24, run the complete test suite, MCP demo and production web build. Confirm the tournament example works through the user interface and via MCP. Fix reproducible defects with focused regression tests.

Add a minimal read-only GitHub Actions workflow for those checks. Reconcile README.md with actual behaviour and include the working example, screenshots only if captured, commands, known limitations and current status. Keep published study claims out of sample results. Update docs/PROGRESS.md. Report local checks separately from any remote CI results.
```

## Prompt 06B · Continuous integration

[SpecReplay CI](.github/workflows/ci.yml) runs on pushes to `main`, pull requests targeting `main` and manual dispatch. A new run supersedes an older run for the same branch or pull request. The single read-only Ubuntu job selects Node from `.nvmrc`, caches npm downloads by lockfile and installs with `npm ci --ignore-scripts`.

Local verification covered workflow validation, `npm run check` and `npm run demo`. The [first GitHub Actions run](https://github.com/Thejas663/specreplay/actions/runs/51935773896) also built the production workspace, installed Chromium with Linux dependencies and passed the browser suite. See [the progress log](docs/PROGRESS.md) for the verified counts.

## Prompt 06C · Release candidate verification

Verified the committed source at `a214c6a` from a clean Git archive. The browser workflow passed in Chromium, Firefox and WebKit, including byte-identical [Markdown export](examples/tournament-review.md), JSON resume and invalidation of an obsolete decision. Both registered editor tools matched the clean stdio results. See [architecture and data flow](docs/ARCHITECTURE.md) and the [sign-off record](docs/PROGRESS.md#06c--release-candidate-sign-off--2026-12-26).

## Prompt 07A · Local CLI

The [CLI](docs/CLI.md) uses the [shared analysis and review modules](docs/ARCHITECTURE.md). The opt-in policy reports affected pairs locally. It does not post to pull requests or enforce a merge rule. A clean installation passed 82 Node tests, 29 Chromium tests, the stdio demo and the production build. The GitHub repository is public and the npm package remains private.

## Prompt 07B · Automated requirement review

The [PR workflow](docs/PR_REVIEW.md) runs the trusted base reviewer against two committed traces. The proposed merge supplies requirements and the base preserves the original evidence. Valid findings are advisory. The local Git command produces a bounded Markdown summary and optional complete review JSON. The workflow publishes only the summary. A push to `main` verifies standard CI.

## Prompt 07C · Live demonstration

[Requirement Review](https://github.com/Thejas663/specreplay/actions/runs/51995651815) executed the analysis step on the tournament exception. [Standard CI](https://github.com/Thejas663/specreplay/actions/runs/51995651773) passed separately. The [reproduced comparison](docs/PR_REVIEW.md#tournament-demonstration) retained T2's exact quote and left the refund question to a reviewer. Keep the demonstration PR open as a draft.

## Prompt 08A · Product experience and first-visit clarity

The [workspace](docs/WORKSPACE.md#run-the-browser-workspace) opens directly on R2 and T2. The built-in example asks about the refund without suggesting a decision. Imported and edited comparisons use only their own citation results. The production build passed review and keyboard checks at five widths in Chromium, Firefox and WebKit. See the [verification log and screenshots](docs/PROGRESS.md#08a--first-visit-clarity--2026-12-28).

## Prompt 08B · Final production readiness

Local development and `npm run build` still use the root path. Run `npm run build:pages` followed by `npm run test:pages` to verify the isolated `/specreplay/` build in `build/pages/`. [Ubuntu CI](https://github.com/Thejas663/specreplay/actions/runs/52292129619) verified both builds and the new regression checks. See the [browser results](docs/PROGRESS.md#08b--production-readiness--2026-12-28) and [deployment and rollback plan](docs/DEPLOYMENT.md). No deployment workflow was added.

## Prompt 09A · Official public deployment

The [manual Pages workflow](.github/workflows/deploy-pages.yml) deployed `e2f72ea` from `main` in [run 52296599034](https://github.com/Thejas663/specreplay/actions/runs/52296599034). The build uses a clean checkout and production mode. Only the deploy job can publish its verified artifact. See [live verification and screenshots](docs/PROGRESS.md#09a--public-deployment--2026-12-28). Future pushes run standard CI without deploying.

## Prompt 09B · Repository presentation and first GitHub release

The [overview](README.md) links to the [workspace](docs/WORKSPACE.md), [CLI](docs/CLI.md), [MCP contracts](docs/MCP.md) and [PR automation](docs/PR_REVIEW.md). The [walkthrough](https://github.com/Thejas663/specreplay/releases/download/v0.1.0/specreplay-demo.mp4) uses the live synthetic example. The MP4 is a release asset. The responsive screenshots and [social preview](docs/assets/social-preview.png) are in source control. See the [release verification record](docs/PROGRESS.md#09b--repository-presentation-and-first-release--2026-12-29).

Run the [verification commands](README.md#tests-and-continuous-integration) from a clean installation. The workspace tests start their own loopback server. The Pages tests require `build/pages/` from `npm run build:pages`. Confirm Ubuntu CI passed for the exact commit and that the tag is unused before publishing. Verify the tag target, notes and public download against the original file. The npm package stays private. Documentation pushes do not deploy Pages.

## Recovery prompt

```text
Read AGENTS.md and docs/PROGRESS.md. Reproduce the first failure in the current milestone. Locate its cause, apply the smallest in-scope fix, add regression coverage where appropriate and rerun the failing command plus relevant checks. Preserve existing work and keep changes local. Return the fix, actual verification and any concrete blocker.
```
