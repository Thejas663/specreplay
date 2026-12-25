# Working on SpecReplay

Read README.md and docs/PROGRESS.md first. Use the requested numbered prompt in BUILD_GUIDE.md. Consult docs/RESEARCH.md before changing study inputs or scoring.

## How to collaborate

- Implement the requested milestone end to end. Inspect the existing work, make routine reversible decisions, run the checks, and fix regressions in scope. Stop for an unresolved product decision, missing permission, or a concrete blocker.
- Keep changes inside this project. Leave deployment, publishing, billing and global editor settings to the owner unless specifically requested.
- Preserve existing work. Use synthetic examples. Never use credentials, private research material or unreviewed local data in public fixtures.
- For implementation work, update docs/PROGRESS.md with observed results and the next prompt number. Reply briefly with the outcome, changed files, checks run and blockers. Respect read-only tasks.

## Git workflow

- Before staging, verify that `git rev-parse --show-toplevel` matches the project directory. Inspect the branch, working tree and index. Preserve unrelated user changes, including anything already staged.
- Use Conventional Commits. Split meaningful completed changes into separate commits where practical. Run the relevant checks before each commit. Stage only reviewed files or hunks and inspect `git diff --cached` and `git diff --cached --check`. Never commit credentials, secrets, private research data or raw experiment outputs.
- Commit and push each completed, verified implementation milestone to the private GitHub repository `Thejas663/specreplay`. Verify the destination and visibility before pushing and confirm the remote branch contains the commit afterward. Keep Git configuration repository-local and use the verified GitHub identity for `Thejas663`.
- Never force push, rewrite history, delete branches or change repository visibility without explicit permission. If a push is blocked, preserve the local commit and report the blocker.
- Include each commit hash and push status in every completed implementation response. If no commit was created, state why and report that nothing was pushed.

## Engineering rules

- TypeScript, Node 24, native type stripping, ES modules and explicit .ts imports. Keep types erasable. Use the official v2 MCP SDK and Zod. Use npm ci --ignore-scripts for a clean install and keep package-lock.json in sync.
- Share one deterministic TypeScript core across the browser and MCP. Keep Node imports, disk access and MCP dependencies out of browser-facing modules. Validate inputs at each boundary. Return structured MCP output with a matching text fallback. Reserve server stdout for MCP messages.
- Each new behaviour gets one focused regression case. Exercise MCP tool changes through a real stdio client. Run npm run check and npm run demo before declaring success. Never weaken an assertion to hide an error.
- Keep the first release local. Treat imported text as untrusted data. Keep MCP tools read-only and data-only. Avoid new services, credentials, paid APIs and unrelated dependencies. Keep the dependency lockfile current.
- An exact quote establishes a text match. Semantic correctness, completeness, unsupported claims and genuine coverage need independent review. Preserve raw outputs. Keep sample and pilot data distinct from held-out results. Never invent performance figures or publication status.
