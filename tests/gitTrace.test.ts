import assert from "node:assert/strict";
import { mkdirSync, readFileSync, renameSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import test from "node:test";
import { reviewGit } from "../scripts/gitTrace.ts";
import { cricket, gitFixture, tournament } from "./gitFixture.ts";

test("committed base evidence survives artifact edits and dirty worktree files", t => {
  const { cwd, trace, path, git, commit } = gitFixture(t, "sample traces/cricket policy.json");
  const base = commit(cricket);
  const head = commit({ ...tournament, artifacts: [] });
  writeFileSync(path, "uncommitted");
  git("add", trace);
  writeFileSync(path, "still dirty");
  const status = git("status", "--porcelain");
  const review = reviewGit({ base, head, trace }, cwd);
  assert.deepEqual(review.input, { previous: cricket, nextRequirements: tournament.requirements });
  assert.deepEqual([...review.pairs.keys()], ["R2/T2"]);
  assert.deepEqual(review.comparison.report.changed, ["R2"]);
  assert.deepEqual(review.comparison.report.impacts[0]?.citations, [
    { artifactId: "T2", evidenceIndex: 0, previousStatus: "exact_quote", nextStatus: "exact_quote" },
  ]);
  assert.deepEqual(review.comparison.report.existingIssues.map(i => [i.artifactId, i.status]),
    [["T3", "quote_mismatch"], ["T4", "unknown_requirement"]]);
  assert.equal(review.comparison.report.semanticReview, "required");
  assert.equal(git("status", "--porcelain"), status);
  assert.equal(readFileSync(path, "utf8"), "still dirty");
  assert.equal(git("rev-parse", "HEAD"), head);
});

test("a proposed merge preserves independent base edits that the topic tip lacks", t => {
  const { cwd, trace, git, commit } = gitFixture(t);
  const ancestor = commit(cricket);
  const requirements = cricket.requirements.map(r => r.id === "R1" ? { ...r, text: r.text + " Check all nets." } : r);
  const base = commit({ ...cricket, requirements });
  git("switch", "--quiet", "--detach", ancestor);
  const topic = commit(tournament);
  git("switch", "--quiet", "--detach", base);
  git("merge", "--quiet", "--no-ff", "--no-edit", topic);
  const head = git("rev-parse", "HEAD");
  assert.equal(git("rev-parse", head + "^1"), base);
  assert.equal(git("rev-parse", head + "^2"), topic);
  assert.deepEqual(reviewGit({ base, head: topic, trace }, cwd).comparison.report.changed, ["R1", "R2"]);
  assert.deepEqual(reviewGit({ base, head, trace }, cwd).comparison.report.changed, ["R2"]);
});

test("unchanged, reordered and artifact-only edits keep the same empty queue", t => {
  const { cwd, trace, commit } = gitFixture(t);
  const base = commit(cricket);
  for (const head of [commit(cricket), commit({ ...cricket, requirements: cricket.requirements.toReversed() }),
    commit({ ...cricket, artifacts: [] })]) {
    const review = reviewGit({ base, head, trace }, cwd);
    assert.equal(review.comparison.changeCount, 0);
    assert.equal(review.pairs.size, 0);
    assert.equal(review.comparison.issueCount, 2);
  }
});

test("added and removed rules keep distinct pairs and repeated citation indexes", t => {
  const { cwd, trace, commit } = gitFixture(t);
  const spec = cricket.artifacts[0]!;
  const base = commit({ ...cricket, artifacts: [{ ...spec, evidence: [...spec.evidence, ...spec.evidence] },
    ...cricket.artifacts.slice(1)] });
  const head = commit({ ...cricket, requirements: [...cricket.requirements.slice(1), { id: "R4", text: "New" }] });
  const review = reviewGit({ base, head, trace }, cwd);
  assert.deepEqual(review.comparison.report.added, ["R4"]);
  assert.deepEqual(review.comparison.report.removed, ["R1"]);
  assert.deepEqual([...review.pairs.keys()], ["R1/S1", "R1/T1"]);
  assert.deepEqual(review.comparison.report.impacts[0]?.citations.map(c => c.evidenceIndex), [0, 1, 0]);
});

test("raw committed Unicode and mixed separators survive, and a 12-hour edit mismatches", t => {
  const { cwd, trace, commit } = gitFixture(t);
  const original = "予約 🏏\r\n" + cricket.requirements[1]!.text + "\nCafé\r";
  const withRule = (text: string) => ({ ...cricket, requirements: [{ id: "R2", text }] });
  const base = commit(Buffer.from("\uFEFF" + JSON.stringify(withRule(original))));
  const head = commit(withRule(original.replace("24", "12")));
  const review = reviewGit({ base, head, trace }, cwd);
  assert.equal(review.input.previous.requirements[0]?.text, original);
  assert.equal(review.input.nextRequirements[0]?.text, original.replace("24", "12"));
  assert.equal(review.comparison.report.impacts[0]?.citations[0]?.nextStatus, "quote_mismatch");
});

test("only full available commit IDs are accepted, never refs, ranges or other objects", t => {
  const { cwd, trace, git, commit } = gitFixture(t);
  const base = commit(cricket);
  for (const head of ["HEAD", "main", base.slice(0, 10), base + "^", "--help", "a".repeat(39) + "\n"]) {
    assert.throws(() => reviewGit({ base, head, trace }, cwd), /full .*commit SHA/);
  }
  assert.throws(() => reviewGit({ base, head: "0".repeat(40), trace }, cwd), /Unavailable proposed/);
  assert.throws(() => reviewGit({ base: git("rev-parse", "HEAD:" + trace), head: base, trace }, cwd), /commit object/);
});

test("new, deleted and renamed traces require a baseline at the same path", t => {
  const { trace, cwd, path, commit } = gitFixture(t);
  const empty = commit();
  const base = commit(cricket);
  renameSync(path, path + ".moved");
  const head = commit();
  assert.throws(() => reviewGit({ base: empty, head: base, trace }, cwd), /No baseline/);
  assert.throws(() => reviewGit({ base, head, trace }, cwd), /deleted or renamed/);
  assert.throws(() => reviewGit({ base, head: empty, trace }, cwd), /deleted or renamed/);
});

test("unsafe pathspecs, symlinks and trees cannot be read as regular traces", t => {
  const { cwd, trace, path, commit } = gitFixture(t);
  const base = commit(cricket);
  for (const unsafe of ["../x.json", "/x.json", "a/../b.json", "a\\b.json", "x//b.json", ":/x.json",
    "-x.json", ".git/config.json", "a\nx.json", "*.json", "a;echo.json", "a.json\0", "a.json\n"]) {
    assert.throws(() => reviewGit({ base, head: base, trace: unsafe }, cwd), /safe repository-relative/);
  }
  unlinkSync(path);
  symlinkSync("untrusted.json", path);
  const link = commit();
  unlinkSync(path);
  mkdirSync(path);
  writeFileSync(path + "/nested", "example");
  const tree = commit();
  for (const head of [link, tree]) assert.throws(() => reviewGit({ base, head, trace }, cwd), /regular file/);
});

test("both complete traces must be valid even when only proposed artifacts are malformed", t => {
  const { cwd, trace, commit } = gitFixture(t);
  const base = commit(cricket);
  for (const [data, reason] of [
    [Buffer.from([0xff]), /invalid UTF-8/], [Buffer.from("{"), /invalid JSON/],
    [tournament.requirements, /Invalid proposed trace/],
    [{ ...cricket, requirements: [...cricket.requirements, ...cricket.requirements] }, /Duplicate requirement/],
    [{ ...cricket, artifacts: [...cricket.artifacts, ...cricket.artifacts] }, /Duplicate artifact/],
  ] as const) {
    const head = commit(data);
    assert.throws(() => reviewGit({ base, head, trace }, cwd), reason);
    assert.throws(() => reviewGit({ base: head, head: base, trace }, cwd), /base trace/);
  }
});
