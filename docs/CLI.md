# SpecReplay CLI

Use Node.js 24 and the [repository installation](../README.md#quick-start). Run from the project root. The CLI reads local JSON files and runs the [shared analysis](ARCHITECTURE.md) without a browser, editor, MCP server or network connection.

```sh
npm run --silent cli -- --help
npm run --silent cli -- --version
npm run --silent cli -- audit --help
npm run --silent cli -- review --help
```

## Commands

| Command | Required inputs | Formats |
| --- | --- | --- |
| `audit` | `--input` [complete trace](../examples/cricket.json) | `text` (default), `json` |
| `review` | `--previous` complete trace and `--next` [proposed requirements array](../examples/tournament-requirements.json) | `text` (default), `json`, `markdown`, `review-json` |

The same [schemas and limits](MCP.md#mcp-tool-contracts) apply to the CLI and MCP. Inputs must be valid UTF-8 JSON. A leading BOM is accepted. String values preserve Unicode, whitespace and line endings. An empty proposal (`[]`) removes every previous rule. Options are single-use. Unknown options and unsupported formats are errors.

```sh
npm run --silent cli -- audit --input examples/cricket.json --format json
npm run --silent cli -- review --previous examples/cricket.json --next examples/tournament-requirements.json --format json
npm run --silent cli -- review --previous examples/cricket.json --next examples/tournament-requirements.json --format markdown
```

- `text` lists IDs, citation statuses and evidence gaps or impacts. Citation numbers start at 1 for readers.
- `json` returns the complete `audit_trace` or `review_changes` result, including zero-based evidence indexes. It contains no human decisions.
- `markdown` produces the workspace's full report, including historical issues and pending follow-up.
- `review-json` saves version 1 inputs and an empty decision list. Each affected pair starts Pending. Open the file with **Import JSON → Saved review → Resume review**. Record decisions in the workspace and export the updated review.
- `--name` sets the review title for text, Markdown and saved reviews. It defaults to the previous trace's filename. It must be nonblank and at most 512 UTF-16 code units. The engine JSON is independent of this title.

## Start a browser review

```sh
npm run --silent cli -- review --previous examples/cricket.json \
  --next examples/tournament-requirements.json --name "Tournament bookings" \
  --format review-json --output "Tournament review.json"
```

Open the file in the [workspace](WORKSPACE.md#review-a-change). Only R2 changed. T2 needs review even though its quote still matches. T3 and T4 remain separate historical issues.

## Output and automation

Use `--silent` to suppress npm headers. The CLI writes only the selected result to stdout and diagnostics to stderr. With `--output`, stdout stays empty. Use an existing destination directory and quote paths containing spaces.

```sh
npm run --silent cli -- review --previous examples/cricket.json \
  --next examples/tournament-requirements.json --name "Tournament review" \
  --format review-json --output "Pending review.json" --fail-on-review
```

This example writes the review and exits **1** because R2 affects T2. The surviving quote still needs semantic review. SpecReplay follows explicit evidence links only. An affected test may still be valid.

| Exit | Meaning |
| --- | --- |
| 0 | Success, including review findings under the default policy. |
| 1 | A successful `review --fail-on-review` found at least one affected requirement–artifact pair. The requested result is still available. |
| 2 | Invalid arguments, malformed or invalid inputs, or an operational failure. |

Historical issues alone and changes without affected pairs return 0 even with the policy enabled. Repeated citations for a pair count once. The flag affects only the local process exit code.

Existing outputs require `--force` with `--output`. The CLI rejects input aliases, symbolic link destinations and directories. It closes a private temporary file in the destination directory before installing it. New files require hard-link support. Forced replacements use a rename. Prefer `--output` for these safeguards because shell redirection can truncate a file before the CLI starts.

Keep exported files out of public commits. Saved reviews contain the complete inputs in plain text. Markdown reports can also contain source text and notes.

## Git comparison

```sh
npm run --silent review:git -- --help
npm run --silent review:git -- --base "$BASE_SHA" --head "$MERGE_SHA" --trace traces/cricket.json
```

- Use full local commit IDs in the repository's object format, 40 or 64 hexadecimal digits. The command rejects branch names, abbreviated IDs, tags and missing commits. No fetch or checkout is performed.
- `--trace` names the same repository-relative regular `.json` file in each commit. Each segment starts with an ASCII letter, digit or underscore and may also contain internal spaces, hyphens and dots. Trailing spaces or dots, traversal, absolute paths and symlinks are invalid. The path limit is 240 characters. Each blob must fit within 64 MiB and pass the complete trace schema.
- The base supplies the artifacts and citations. Only requirements come from the proposed commit. Use the proposed merge as `--head` to reproduce a PR. The [workflow contract](PR_REVIEW.md) includes fetch commands, outcomes and sample output.
- Markdown goes to stdout unless `--summary <file>` is set. Add `--review-json <file>` for the complete version 1 file named after the tracked path. Both flags require distinct new destinations in existing directories. Use paths without `..` segments. Each file is published exclusively. There is no overwrite option or transaction across files.
- The Git command is advisory. It exits 0 for any valid comparison and 2 for invalid arguments, unavailable inputs or operational failures. Diagnostics go to stderr. The regular CLI's `--fail-on-review` policy applies only to `cli -- review`.
