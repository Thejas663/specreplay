import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { progress } from "../src/decisions.ts";
import { resumeReview } from "../src/reviewFile.ts";
import { cricket, entry, gitFixture, tournament } from "./gitFixture.ts";

function run(cwd: string, args: string[], status = 0) {
  const result = spawnSync(process.execPath, [entry, ...args], { cwd, encoding: "utf8" });
  assert.equal(result.status, status, result.stderr);
  if (status === 0) {
    assert.equal(result.stderr, "");
    return result.stdout;
  }
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /^SpecReplay: [^\n]+\n$/);
  return result.stderr;
}

function options(base: string, head: string, trace: string) {
  return ["--base", base, "--head", head, "--trace", trace];
}

test("tournament impact is advisory, deterministic and resumable with all base evidence", t => {
  const { cwd, trace, commit, git } = gitFixture(t, "team traces/booking rules.json");
  const base = commit(cricket);
  const head = commit({ ...tournament, artifacts: [] });
  const args = options(base, head, trace);
  const summary = run(cwd, args);
  assert.equal(git("status", "--porcelain"), "");
  assert.match(summary, /^## SpecReplay · Human review required/);
  assert.ok(summary.includes("`" + trace + "` · `" + base.slice(0, 12) + "` → `" + head.slice(0, 12) + "`"));
  assert.ok(summary.includes("Changed 1 · Added 0 · Removed 0"));
  assert.ok(summary.includes("Affected specifications 0 · Tests 1 · Distinct pairs 1"));
  assert.ok(summary.includes("| `R2` | changed | " + cricket.requirements[1]!.text + " | " + tournament.requirements[1]!.text + " |"));
  assert.ok(summary.includes("| `R2` | `T2` | 1 | Text changed | Exact quote | Exact quote |"));
  const [impact, historical] = summary.split("### Historical citation issues");
  assert.doesNotMatch(impact!, /T3|T4/);
  assert.match(historical!, /`R3` \| `T3` .*Quote mismatch.*`R9` \| `T4` .*Unknown requirement/s);
  assert.match(summary, /Semantic review required.*Exact quotes confirm text only/);

  const md = join(cwd, "review summary.md");
  const json = join(cwd, "review file.json");
  assert.equal(run(cwd, [...args, "--summary", md, "--review-json", json]), "");
  assert.equal(readFileSync(md, "utf8"), summary);
  const saved = JSON.parse(readFileSync(json, "utf8"));
  assert.deepEqual(saved, { version: 1, name: trace, input: { previous: cricket, nextRequirements: tournament.requirements }, decisions: [] });
  assert.equal(progress(resumeReview(saved)).pending, 1);
});

test("no changes and new unlinked requirements have distinct advisory outcomes", t => {
  const { cwd, trace, commit } = gitFixture(t);
  const base = commit(cricket);
  assert.match(run(cwd, options(base, commit(cricket), trace)), /No requirement changes/);
  const head = commit({ ...cricket, requirements: [...cricket.requirements, { id: "R4", text: "No deposit." }] });
  const summary = run(cwd, options(base, head, trace));
  assert.match(summary, /Changes with no previously linked artifacts/);
  assert.match(summary, /Changed 0 · Added 1 · Removed 0/);
  assert.ok(summary.includes("| `R4` | added | — | No deposit. |"));
  assert.doesNotMatch(summary, /### Affected citations/);
});

test("removed and edited sources count unique artifacts and distinct pairs separately", t => {
  const { cwd, trace, commit } = gitFixture(t);
  const spec = cricket.artifacts[0]!;
  const quote = cricket.artifacts[2]!.evidence[0]!;
  const base = commit({ ...cricket, artifacts: [{ ...spec, evidence: [...spec.evidence, quote, quote] }, ...cricket.artifacts.slice(1)] });
  const requirements = cricket.requirements.slice(1).map(r => ({ ...r, text: r.text.replace("24", "12") }));
  const summary = run(cwd, options(base, commit({ ...cricket, requirements }), trace));
  assert.match(summary, /Changed 1 · Added 0 · Removed 1/);
  assert.match(summary, /Affected specifications 1 · Tests 2 · Distinct pairs 4/);
  assert.match(summary, /`R1` \| `S1` \| 1 \| Requirement removed \| Exact quote \| Unknown requirement/);
  assert.match(summary, /`R2` \| `S1` \| 3 \| Text changed \| Exact quote \| Quote mismatch/);
  assert.match(summary, /`R2` \| `T2` \| 1 \| Text changed \| Exact quote \| Quote mismatch/);
});

test("untrusted prose stays in one escaped table cell, with exact original content in JSON", t => {
  const { cwd, trace, commit } = gitFixture(t);
  const text = "# fake\r\n::error::\n@owner | [click](https://bad) <b> & `x` **bold** www.bad.test \u202e\u2028\t";
  const base = commit(cricket);
  const head = commit({ ...cricket, requirements: [{ id: "R2", text }] });
  const json = join(cwd, "raw.json");
  const summary = run(cwd, [...options(base, head, trace), "--review-json", json]);
  assert.doesNotMatch(summary, /^# fake|::|@owner|\[click\]|https:|<b>|`x`|\*\*bold|www\.|\p{Cf}|\p{Zl}|\r|\t/mu);
  assert.ok(summary.includes("&#64;owner \\| \\[click\\]"));
  assert.ok(summary.includes("&lt;b&gt; &amp;"));
  assert.equal(JSON.parse(readFileSync(json, "utf8")).input.nextRequirements[0].text, text);
});

test("large summaries show exact remaining counts while all 2,000 citations can be resumed", t => {
  const { cwd, trace, commit } = gitFixture(t);
  const requirements = Array.from({ length: 100 }, (_, i) => ({ id: "R" + i, text: "@".repeat(4000) }));
  const artifacts = Array.from({ length: 200 }, (_, i) => ({
    id: "T" + i, kind: "test", text: "Case", evidence: Array.from({ length: 10 }, () => ({
      requirementId: "R" + (i % 100), quote: "old mismatch",
    })),
  }));
  const previous = { requirements, artifacts };
  const nextRequirements = requirements.map(r => ({ ...r, text: "🏏".repeat(2000) }));
  const base = commit(previous);
  const head = commit({ requirements: nextRequirements, artifacts: [] });
  const json = join(cwd, "full.json");
  const summary = run(cwd, [...options(base, head, trace), "--review-json", json]);
  assert.ok(Buffer.byteLength(summary) < 64 * 1024);
  assert.ok(summary.includes("(+3880 characters)") && summary.includes("(+1880 characters)"));
  assert.doesNotMatch(summary, /�/);
  assert.match(summary, /90 more rows omitted.*1988 more rows omitted.*1992 more rows omitted/s);
  assert.match(summary, /Tests 200 · Distinct pairs 200/);
  const review = resumeReview(JSON.parse(readFileSync(json, "utf8")));
  assert.deepEqual(review.input, { previous, nextRequirements });
  assert.equal(progress(review).pending, 200);
  assert.equal(review.comparison.issueCount, 2000);
});

test("invalid arguments, unavailable revisions and invalid snapshots fail without a report", t => {
  const { cwd, trace, commit } = gitFixture(t);
  const base = commit(cricket);
  const args = options(base, base, trace);
  assert.match(run(cwd, ["--help"]), /--review-json/);
  for (const invalid of [[], ["--base"], [...args, "--base", base], [...args, "--help"], [...args, "--secret"],
    [...args, "--summary="], [...args, "extra"], options("main", base, trace), options(base, "0".repeat(40), trace)]) {
    run(cwd, invalid, 2);
  }
  const head = commit({ ...cricket, "@fake\n::warning::": "private" });
  const error = run(cwd, [...options(base, head, trace), "--review-json", "failed.json"], 2);
  assert.match(error, /Invalid proposed trace.*unexpected field/);
  assert.doesNotMatch(error, /fake|warning|private/);
  assert.ok(!existsSync(join(cwd, "failed.json")));
});

test("preflight rejects existing, aliased and unsafe outputs before writing either file", t => {
  const { cwd, trace, path, commit } = gitFixture(t);
  const base = commit(cricket);
  const args = [...options(base, base, trace), "--review-json", "first.json"];
  writeFileSync(join(cwd, "taken.md"), "preserve");
  symlinkSync("missing.md", join(cwd, "link.md"));
  symlinkSync(".", join(cwd, "alias"));
  unlinkSync(path);
  for (const out of ["taken.md", "link.md", ".", "absent/report.md", ".git/extra", trace, "alias/first.json"]) {
    run(cwd, [...args, "--summary", out], 2);
    assert.ok(!existsSync(join(cwd, "first.json")));
  }
  assert.equal(readFileSync(join(cwd, "taken.md"), "utf8"), "preserve");
  assert.ok(!existsSync(path));
  assert.ok(!existsSync(join(cwd, "missing.md")));
});
