# SpecReplay architecture

SpecReplay has three independent entry points. The React workspace, Node CLI and local MCP server use one deterministic TypeScript core. The CLI can prepare a pending review. The workspace lets a person record decisions and notes.

```mermaid
flowchart TD
    Files["Trace and proposal"] --> App["React workspace"]
    Files --> CLI["scripts/cli.ts"]
    Git["Base and proposed merge blobs"] --> Adapter["scripts/gitTrace.ts"]
    Adapter -->|Base trace and proposed requirements| Model
    Review --> Summary["scripts/impactSummary.ts"]
    Summary --> Job["GitHub job summary or local Markdown"]
    App --> Model["src/comparison.ts"]
    CLI -->|review| Model
    CLI -->|audit| Audit["src/audit.ts"]
    Client["MCP client"] <-->|stdio| Server["src/server.ts"]
    Model --> Audit
    Model --> Impact["src/review.ts"]
    Server -->|audit_trace| Audit
    Server -->|review_changes| Impact
    Impact -->|Schemas and quoteStatus| Audit
    Model -->|Grouped findings| Review["src/decisions.ts"]
    App -->|Decisions and notes| Review
    Review --> Save["src/reviewFile.ts"]
    Save -->|Resume version 1 JSON| App
    Review --> Report["src/report.ts"]
    Report --> Markdown["Markdown report"]
```

## Shared analysis

[audit.ts](../src/audit.ts) defines strict Zod schemas. An original trace contains 1–100 requirements and up to 200 artifacts. Each requirement has an ID and text. A specification or test has its own ID, kind, text and up to ten evidence entries. Each entry names one requirement and quotes it. IDs are unique within each collection. Text and quotes must be nonblank and fit within 4,000 UTF-16 code units.

- **Evidence auditing** starts when `auditTrace` indexes the original requirements by ID. `quoteStatus` checks for a case-sensitive, contiguous substring in the cited source. The audit preserves every citation index, distinguishes missing IDs from mismatches and lists gaps in exact evidence separately for tests and specifications.
- **Change analysis** in [review.ts](../src/review.ts) compares the original trace with 0–100 proposed requirements by ID and complete text. A changed or removed rule brings each linked artifact into review once, even if an old quote mismatched or still matches. Every impacted citation keeps its before and after status. Previous issues remain separate. An addition cannot create a previous dependency.

For example, the [tournament proposal](../examples/tournament-requirements.json) changes R2 outside T2's quote. The quote stays exact and T2 still needs review. Neither tool infers uncited dependencies or decides whether a refund is justified. Both return `semanticReview: "required"`.

## Shared review and export

[comparison.ts](../src/comparison.ts) combines the two analyses by artifact ID and evidence index, then groups citations by requirement and artifact. It retains the original change report for machine-readable output.

[decisions.ts](../src/decisions.ts) tracks one decision and optional note per affected requirement–artifact pair. Pending is the default. Needs clarification counts as reviewed and unresolved. Update needed creates follow-up work. Decisions leave machine findings unchanged.

Each saved entry includes its original and proposed text, artifact kind and text, and sorted quotes for that pair. Reordering quotes preserves a decision. Changing the text or duplicate count invalidates it. A stale pair returns to Pending without its old note. A live edit drops pairs that leave the queue.

- [reviewFile.ts](../src/reviewFile.ts) saves the review name, inputs and recorded decisions in plain-text version 1 JSON. Resume validates the file, recomputes findings and rejects duplicate or dangling entries before accepting the session.
- [report.ts](../src/report.ts) escapes imported prose and builds a Markdown report for sharing. Both exports use the complete session regardless of filters or page. Only version 1 review JSON can resume a review.

## Local CLI

[cli.ts](../scripts/cli.ts) and [reviewGit.ts](../scripts/reviewGit.ts) share [argument validation and diagnostics](../scripts/cliRuntime.ts) using Node's `parseArgs`. [cliFiles.ts](../scripts/cliFiles.ts) handles strict UTF-8 decoding and file writes. A complete temporary file is linked into place for a new destination or renamed over an explicitly replaceable file. [cliText.ts](../scripts/cliText.ts) formats terminal results. The CLI sends diagnostics to stderr and reserves stdout for results.

The audit command calls `auditTrace`. Review starts a shared session with `startReview`, which uses `reviewChanges` through the comparison module. The optional exit policy checks the affected pair count after building the report. Historical issues alone cannot trigger it. See the [CLI contract](CLI.md).

## Git and pull request review

[gitTrace.ts](../scripts/gitTrace.ts) invokes Git without a shell, validates commit objects and regular-file tree entries, then reads raw blobs by ID. It validates both complete traces with `auditInput` and passes the original trace and proposed requirements to `startReview`. Artifact edits in the proposal cannot erase dependencies. No checkout, filesystem input or Git command enters the browser core.

[impactSummary.ts](../scripts/impactSummary.ts) renders a bounded view of that session using the shared Markdown escaping and evidence labels. Counts cover all findings. The optional local export uses `saveReview` on the full session. The [PR workflow](PR_REVIEW.md) selects the trusted base for installation and execution and supplies the proposed merge SHA for data. Standard CI remains independent.

## Browser session and rendering limits

[App.tsx](../web/App.tsx) starts with the synthetic example. [input.ts](../web/input.ts) rejects invalid UTF-8 and applies textarea edits to the original string to preserve untouched line endings. [workspace.ts](../web/workspace.ts) handles filtering, selection, paging and citation labels.

Only startup and **Reset example** use the original example object. An import, a resumed review or a proposal edit creates a separate input, even when its text matches the example. This keeps the demonstration label and PR link tied to the built-in data. The refund question appears only for the built-in R2/T2 pair with no reviewer records.

For each affected pair, `reviewReason` in [workspace.ts](../web/workspace.ts) uses the artifact kind and the comparison's before and after citation statuses. [Review.tsx](../web/Review.tsx) associates the explanation with the decision control. These messages neither set decisions nor enter saved files. Progress still comes from the [review records](../src/decisions.ts).

[ReviewControls.tsx](../web/ReviewControls.tsx) requests browser downloads. The exit warning stays active for unsaved edits until the reviewer confirms the current JSON revision. The app cannot verify disk writes or guarantee a browser exit prompt. There is no autosave or server-side history.

[diff.ts](../web/diff.ts) bounds word highlighting at 256 token edits. [Review.tsx](../web/Review.tsx) shows both full texts if a replacement exceeds that budget. Historical issues use pages of at most 40 citations, keeping each artifact's evidence for one rule together. These limits affect presentation only. See the [benchmark method and results](PERFORMANCE.md).

## MCP and verification

[server.ts](../src/server.ts) registers two read-only tools with the MCP TypeScript SDK. The server receives data over stdio, validates inputs and returns structured results with a matching JSON text fallback. It reserves stdout for protocol messages. It accepts no file paths and stores no review state.

[SpecReplay CI](../.github/workflows/ci.yml) installs from the lockfile on Ubuntu and runs both TypeScript checks, Node tests, the [stdio demo](../scripts/demo.ts), both builds and [Chromium workspace tests](../tests/browser/workspace.test.ts). The [MCP tests](../tests/server.test.ts) start a separate server process. [CLI tests](../tests/cli.test.ts) invoke real child processes in a temporary directory. Chromium resumes a CLI-generated file and exports a human decision through the Vite development workspace.

The [Pages configuration](../vite.pages.config.ts) gives the same browser entry point a `/specreplay/` base and disables copying the public directory. The [Pages tests](../tests/pages/site.test.ts) check the output inventory, then serve built files on loopback exclusively at the project path. CI does not deploy. Cross-browser production checks and registered editor connections are recorded in the [verification log](PROGRESS.md).
