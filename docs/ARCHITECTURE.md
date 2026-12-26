# SpecReplay architecture

SpecReplay has two entry points. The React workspace imports the same TypeScript analysis functions as the local MCP server. Either entry point can run on its own. Only the workspace holds a human review session.

```mermaid
flowchart TD
    Files["Example, imported JSON or proposal edits"] --> App["React workspace"]
    App --> Model["web/workspace.ts"]
    Client["MCP client"] <-->|stdio| Server["src/server.ts"]
    Model --> Audit["src/audit.ts"]
    Model --> Impact["src/review.ts"]
    Server -->|audit_trace| Audit
    Server -->|review_changes| Impact
    Impact -->|Schemas and quoteStatus| Audit
    Model -->|Grouped findings| Review["web/decisions.ts"]
    App -->|Decisions and notes| Review
    Review --> Save["web/reviewFile.ts"]
    Save -->|Version 1 JSON| Files
    Review --> Report["web/report.ts"]
    Report --> Markdown["Markdown download"]
```

## Shared analysis

[audit.ts](../src/audit.ts) defines strict Zod schemas. An original trace contains 1–100 requirements and up to 200 artifacts. Each requirement has an ID and text. A specification or test has its own ID, kind, text and up to ten evidence entries. Each entry names one requirement and quotes it. IDs are unique within each collection. Text and quotes must be nonblank and fit within 4,000 UTF-16 code units.

- **Evidence auditing** starts when `auditTrace` indexes the original requirements by ID. `quoteStatus` checks for a case-sensitive, contiguous substring in the cited source. The audit preserves every citation index, distinguishes missing IDs from mismatches and lists gaps in exact evidence separately for tests and specifications.
- **Change analysis** in [review.ts](../src/review.ts) compares the original trace with 0–100 proposed requirements by ID and complete text. A changed or removed rule brings each linked artifact into review once, even if an old quote mismatched or still matches. Every impacted citation keeps its before and after status. Previous issues remain separate. An addition cannot create a previous dependency.

For example, the [tournament proposal](../examples/tournament-requirements.json) changes R2 outside T2's quote. The quote stays exact and T2 still needs review. Neither tool infers uncited dependencies or decides whether a refund is justified. Both return `semanticReview: "required"`.

## Browser session

[App.tsx](../web/App.tsx) starts with the synthetic example. [input.ts](../web/input.ts) rejects invalid UTF-8 before parsing JSON and applies textarea edits to the original string to preserve untouched line endings. [workspace.ts](../web/workspace.ts) combines the two analyses by artifact ID and evidence index, then groups citations by requirement and artifact.

[decisions.ts](../web/decisions.ts) tracks one decision and optional note per affected requirement–artifact pair. Pending is the default. Needs clarification counts as reviewed and unresolved. Update needed creates follow-up work. Decisions leave machine findings unchanged.

Each saved entry includes its original and proposed text, artifact kind and text, and sorted quotes for that pair. Reordering quotes preserves a decision. Changing the text or duplicate count invalidates it. A stale pair returns to Pending without its old note. A live edit drops pairs that leave the queue.

- [reviewFile.ts](../web/reviewFile.ts) saves the review name, inputs and recorded decisions in plain-text version 1 JSON. Resume validates the file, recomputes findings and rejects duplicate or dangling entries before accepting the session.
- [report.ts](../web/report.ts) escapes imported prose and builds a Markdown report for sharing. Both exports use the complete session regardless of filters or page. Only JSON can resume a review.
- [ReviewControls.tsx](../web/ReviewControls.tsx) requests browser downloads. The exit warning stays active for unsaved edits until the reviewer confirms the current JSON revision. The app cannot verify disk writes or guarantee a browser exit prompt. There is no autosave or server-side history.

## Rendering limits

[diff.ts](../web/diff.ts) bounds word highlighting at 256 token edits. [Review.tsx](../web/Review.tsx) shows both full texts if a replacement exceeds that budget. Historical issues use pages of at most 40 citations, keeping each artifact's evidence for one rule together. These limits affect presentation only. See the [benchmark method and results](PERFORMANCE.md).

## MCP and verification

[server.ts](../src/server.ts) registers two read-only tools with the MCP TypeScript SDK. The server receives data over stdio, validates inputs and returns structured results with a matching JSON text fallback. It reserves stdout for protocol messages. It accepts no file paths and stores no review state.

[SpecReplay CI](../.github/workflows/ci.yml) installs from the lockfile on Ubuntu and runs both TypeScript checks, Node tests, the [stdio demo](../scripts/demo.ts), the production build and [Chromium tests](../tests/browser/workspace.test.ts). The [MCP tests](../tests/server.test.ts) start a separate server process. Browser tests use a Vite development server. Production preview in three browser engines and registered editor connections are separate [release checks](PROGRESS.md).
