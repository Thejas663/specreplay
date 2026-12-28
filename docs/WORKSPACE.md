# Browser workspace

[Open the live demo](https://thejas663.github.io/specreplay/) or follow the [local installation steps](../README.md#quick-start). Both open the same synthetic example.

## Run the browser workspace

```sh
npm run dev
```

Open [the local workspace](http://127.0.0.1:5173/) or the loopback URL printed by Vite if that port is occupied. The browser processes your files locally without an MCP process or an upload. Save a review file before leaving the tab. Reloading opens a fresh example.

![The live workspace shows R2's tournament exception beside T2's matching quote and the question about refunds.](screenshots/09a/desktop.png)

[Live mobile workspace](screenshots/09a/mobile.png) · [Completed review with one update to make](screenshots/09a/mobile_follow_up.png) · [Sample Markdown report](../examples/tournament-review.md)

## Review a change

1. The **Built-in example** opens [the cricket trace](../examples/cricket.json) alongside [the tournament proposal](../examples/tournament-requirements.json). R2 adds an exception outside T2's exact quote. Read **Why review?** beneath the quote and check whether R2 supports the expected outcome. The example question and [PR #1](https://github.com/Thejas663/specreplay/pull/1) link stay out of imported and edited comparisons.
2. In T2, set **Reviewer decision** to **Needs clarification**. Choose **Add note** and enter “Which policy supports T2’s full refund expectation?” The evidence status stays the same. Progress shows one reviewed pair and one unresolved question.
3. Select **Export → Export Markdown report** for a pull request. Choose **Export → Save review JSON** to keep a resumable copy. Check your downloads, then select **I saved the file**. To reopen it, use **Import JSON → Saved review**, choose the file and select **Resume review**.
4. Edit R2, replace 24 with 12 and confirm **Apply and clear review**. T2 returns to **Pending**, the old note disappears and the quote now mismatches. **… → Restore original** removes the change from the queue. **Existing issues** still shows T3's previous mismatch and T4's missing R9.

Use **+** to add a proposed requirement and **…** to remove one. **Changed** includes additions and removals. Expand a card to see all its quotes, change the decision or edit the optional note (up to 2,000 characters). **Clear** removes both the decision and note after confirmation.

The first keyboard control, **Skip to review**, moves focus past the header and requirement list. Press `/` outside fields and dialogs to search IDs or text in either snapshot. Use arrow keys in the list, Enter to select and Escape to dismiss a dialog. On narrow screens **Requirements** opens the list.

## Large comparisons

SpecReplay highlights word changes, including small edits near the 4,000-character limit. When a replacement exceeds 256 token insertions and deletions combined, a notice explains why the comparison shows both complete texts without word highlighting. The audit and review queue still use the exact sources.

**Existing issues** shows up to 40 citations per page. Use the previous and next buttons or jump to a page by number. Citations for the same artifact under one requirement stay together. **View rule** opens the source when available. The total count, saved JSON and Markdown report cover the entire review regardless of page or filters.

## What counts as reviewed

Overall progress counts each affected requirement and artifact ID pair once, across all filters. Repeating a citation adds no work. An artifact linked to two changed rules needs two decisions. The **Change review** tab counts distinct affected artifacts. **Existing issues** counts individual original citation problems. A mismatch against a known rule can also need review if that rule changes. A previously missing reference stays historical.

| Decision | Reviewed | Unresolved | Next action |
| --- | --- | --- | --- |
| Pending | No | Yes | Inspect the evidence and expected behaviour. A note alone leaves the decision pending. |
| Still valid | Yes | No | No update requested. |
| Update needed | Yes | No | Track the artifact update separately and check its citations. |
| Needs clarification | Yes | Yes | Resolve the question with the requirement owner. |

**Review complete** means no pairs remain pending or in need of clarification. Follow-up updates may still be outstanding. Human decisions never change the machine findings. Exact quotations alone cannot establish semantic correctness or test coverage.

## Local files and stale decisions

All three JSON inputs require UTF-8. A leading UTF-8 byte order mark is optional. If a file has invalid bytes, SpecReplay identifies the field and leaves the open review intact. Re-export that file as UTF-8 from its original source.

Editing a proposal preserves untouched line endings, including mixed LF and CRLF. New breaks follow the first line ending in the current text, defaulting to LF. The 4,000-character limit counts both characters of each stored CRLF.

- **Import JSON → Trace and proposal** accepts a complete trace object with `requirements` and `artifacts`, plus a proposed requirements array. An empty array removes every original rule. The trace filename becomes the review name. When replacing a review, the confirmation shows how many existing entries will carry over.
- Matching IDs retain work only if the original and proposed text, artifact kind and text, and all quotes for that pair still match. Whitespace and duplicate counts matter. Citation order does not. Changed inputs clear the old decision and note and flag the affected pair for review. Removal counts as a change. If a pair leaves the queue, its old decision cannot reappear on a later edit.
- **Save review JSON** downloads a version 1 object with `version`, `name`, `input` (`previous` and `nextRequirements`) and `decisions`. Each entry stores `requirementId`, `artifactId`, `decision`, `note` and a `basis` containing the reviewed text, kind and sorted quotes. A removed proposal uses `null`. Untouched pairs default to Pending. Files contain the full inputs and notes in plain text.
- **Saved review** replaces the session with the file's inputs and decisions. SpecReplay validates the file and recomputes both analyses. Duplicate or dangling entries, unknown fields, imported machine results, unsupported versions and malformed files leave the open session intact. A valid entry with outdated evidence returns to Pending. Files have no signature or reviewer authentication.
- **Export Markdown report** covers the full comparison even while searching or filtering. It includes original and revised rules, affected artifacts, reasons, citation status, decisions, notes, historical issues, unresolved pairs and follow-up work. Imported prose is escaped. The report is for sharing and cannot resume a session.

For unsaved changes, **I saved the file** clears the exit warning only for the exported revision. SpecReplay cannot verify that a download reached disk. If it was blocked or cancelled, dismiss the prompt and try again. Dismissing it or exporting Markdown keeps the warning active. Further edits require a new JSON export and confirmation.

There is no autosave, cloud sync or review history. Reset, clearing a review and replacing unsaved work require confirmation. Browsers may skip exit warnings, especially on mobile.
