# Pull request requirement review

[SpecReplay Requirement Review](../.github/workflows/specreplay-review.yml) reports which existing specifications and tests need another look. It runs separately from [SpecReplay CI](../.github/workflows/ci.yml), which tests and builds the application. A reviewer still decides whether the proposed behavior is correct and completely covered.

## Tracked trace

The workflow monitors [traces/cricket.json](../traces/cricket.json). It starts with the original synthetic cancellation policy. Keep [examples](../examples) stable for regression tests. To monitor a different trace, establish a baseline on `main` first and set the workflow's `TRACE` path. The local command accepts one path per comparison.

Both commits must contain a complete [trace](../README.md#contract-of-audit_trace) at that path, with at least one requirement and an artifacts array. Both snapshots undergo strict validation. The comparison uses **base requirements and base artifacts** plus **proposed requirements**. Edits to proposed artifacts cannot remove a prior citation from the review. To inspect newly authored evidence, audit the proposed trace separately.

The engine compares full text by requirement ID. Reordering rules or editing only artifacts leaves the queue empty. Changing or removing a requirement flags each previously linked artifact once for that requirement. Repeated citations retain their individual evidence positions. An addition has no previous links. An old mismatch can still identify a dependency. An unknown source ID stays a historical issue.

## Run locally

Use a trusted checkout with Node 24, Git and the [locked installation](../README.md#quick-start). Set `BASE_SHA` and `MERGE_SHA` to full commit IDs already available in the local repository. The CLI accepts any two explicit commits and reads their Git objects directly. Staged and unstaged edits do not enter the comparison.

```sh
npm run --silent review:git -- \
  --base "$BASE_SHA" --head "$MERGE_SHA" --trace traces/cricket.json
```

To reproduce the currently available proposed merge for a PR, set `PR_NUMBER` to its numeric ID. Fetch the merge into the trusted checkout without switching to it. Check both IDs against the event for the run you want to reproduce. A newer push or base change can replace the merge ref.

```sh
git fetch --no-tags --no-recurse-submodules origin "refs/pull/$PR_NUMBER/merge"
MERGE_SHA=$(git rev-parse --verify FETCH_HEAD)
BASE_SHA=$(git rev-parse --verify "$MERGE_SHA^1")
REPORT_DIR=$(mktemp -d)
npm run --silent review:git -- \
  --base "$BASE_SHA" --head "$MERGE_SHA" --trace traces/cricket.json \
  --summary "$REPORT_DIR/impact.md" --review-json "$REPORT_DIR/review.json"
```

Both destinations must be new. By default Markdown goes to stdout. `--summary` redirects it to a protected file. `--review-json` saves the entire version 1 comparison with no recorded decisions. Choose **Import JSON → Saved review → Resume review** in the browser. Every affected pair starts Pending. The saved file contains plain-text inputs. Keep it out of commits.

## Results

| Result | Meaning |
| --- | --- |
| Review skipped | The workflow found an identical regular-file entry in both trees. It skipped dependency installation and analysis. The local command always validates both inputs. |
| No requirement changes | The parsed requirement IDs and texts are unchanged. |
| Changes with no previously linked artifacts | Check new or uncited behavior for coverage gaps. |
| Human review required | Inspect each affected pair, including cases where an exact quote survived. |
| Review failed | Check the failing step and diagnostics. Restore missing objects or the original path, correct invalid data, or establish the baseline first. |

Valid comparisons exit **0**, including those with affected pairs. Argument, Git, validation and output errors exit **2**. Missing baselines, deletions and renames fail explicitly. The workflow fails on operational errors. It sets no merge policy.

The summary shows up to 10 changed, added or removed rules, 12 affected citations and 8 historical issues. Each excerpt shows up to 120 Unicode code points. Counts include all items. Truncated sections report omitted rows and excerpts report omitted characters. The saved JSON retains the full inputs for recomputation.

## GitHub execution and trust

- GitHub sends [pull_request events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request) for opened, synchronized and reopened PRs targeting `main`. A newer run supersedes an older run for that PR. Merge conflicts can prevent a run and fork contributions may require approval.
- [Checkout](https://github.com/actions/checkout) selects the trusted base with persisted credentials disabled. The job fetches the event's `GITHUB_SHA` and its parents from the public base repository, including for fork PRs. This synthetic merge includes concurrent changes from `main` that the branch tip may lack. Its first parent must agree with the event base SHA when supplied. If that field is absent, checkout starts at trusted `main` and switches to the merge's first parent before setup.
- Only the base supplies `.nvmrc`, npm scripts, lockfile, dependencies and reviewer code. The job caches npm downloads and runs `npm ci --ignore-scripts`. Git reads the proposed trace as raw data. The workflow never checks out the proposed tree or interpolates PR prose into commands. Review changes to workflow YAML itself carefully, since a PR can propose a different workflow definition.
- The Ubuntu job has a ten-minute timeout, read-only contents permission and pinned official actions. It needs no custom secrets, write token or external review service. It appends escaped Markdown to the [job summary](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands#adding-a-job-summary). GitHub may require sign-in to see the summary. The job posts no comments and uploads no review files.

## Tournament demonstration

[Draft PR #1](https://github.com/Thejas663/specreplay/pull/1) changes only R2 in `traces/cricket.json` and preserves all five artifacts and their evidence. It stays open and unmerged as a demonstration. [Application CI](https://github.com/Thejas663/specreplay/actions/runs/51995651773) passed all 128 tests. The separate [requirement review job](https://github.com/Thejas663/specreplay/actions/runs/51995651815/job/160763767247) installed the base dependencies and ran **Review committed requirements** successfully.

The run compared base `3773c71b60b5` with GitHub's proposed merge `fe51420e98a4`. Its second parent was the demo head `ad39e85cd689`. GitHub can regenerate the merge ref as `main` advances.

The Markdown below comes from an independent CLI replay of those commits. Visual comparison with the repository owner's screenshot of the [published summary](https://github.com/Thejas663/specreplay/actions/runs/51995651815) confirmed all three tables, revision IDs, counts, citation statuses and the semantic review warning. The screenshot is not published here.

## SpecReplay · Human review required

`traces/cricket.json` · `3773c71b60b5` → `fe51420e98a4`

Changed 1 · Added 0 · Removed 0

Affected specifications 0 · Tests 1 · Distinct pairs 1

### Requirement changes

| ID | Change | Previous | Revised |
| --- | --- | --- | --- |
| `R2` | changed | Allow cancellation at least 24 hours before practice. | Allow cancellation at least 24 hours before practice. Tournament bookings are exempt. |

### Affected citations

| Requirement | Artifact | Citation | Reason | Before | After |
| --- | --- | --- | --- | --- | --- |
| `R2` | `T2` | 1 | Text changed | Exact quote | Exact quote |

### Historical citation issues

| Requirement | Artifact | Citation | Baseline status |
| --- | --- | --- | --- |
| `R3` | `T3` | 1 | Quote mismatch |
| `R9` | `T4` | 1 | Unknown requirement |

**Semantic review required.** Exact quotes confirm text only. Check expected behavior and uncited dependencies.
