import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { auditInput, requirementList } from "../src/audit.ts";

// Keep fixture inputs stable when a PR edits the monitored trace itself.
const original = new URL("../examples/cricket.json", import.meta.url);
const proposal = new URL("../examples/tournament-requirements.json", import.meta.url);
export const cricket = auditInput.parse(JSON.parse(readFileSync(original, "utf8")));
export const tournament = { ...cricket, requirements: requirementList.parse(JSON.parse(readFileSync(proposal, "utf8"))) };
export const entry = fileURLToPath(new URL("../scripts/reviewGit.ts", import.meta.url));

export function gitFixture(t: TestContext, trace = "traces/cricket.json") {
  const cwd = mkdtempSync(join(tmpdir(), "specreplay git "));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const path = join(cwd, trace);
  mkdirSync(dirname(path), { recursive: true });
  const env = {
    PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_AUTHOR_DATE: "2026-01-01T00:00:00Z", GIT_COMMITTER_DATE: "2026-01-01T00:00:00Z",
  };
  function git(...args: string[]) {
    return execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
  }
  git("init", "--quiet", "--initial-branch=main");
  git("config", "user.name", "SpecReplay fixture");
  git("config", "user.email", "fixture@example.invalid");

  function commit(value?: unknown) {
    if (value !== undefined) {
      writeFileSync(path, Buffer.isBuffer(value) ? value : JSON.stringify(value, null, 2) + "\n");
    }
    git("add", "-A");
    git("commit", "--quiet", "--allow-empty", "-m", "Synthetic snapshot");
    return git("rev-parse", "HEAD");
  }
  return { cwd, path, trace, git, commit };
}
