import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { reviewInput } from "../src/review.ts";
import { decide, progress, startReview } from "../web/decisions.ts";
import { markdownReport } from "../web/report.ts";
import { exportName, resumeReview, saveReview } from "../web/reviewFile.ts";

async function fixture(file: string) {
  return JSON.parse(await readFile(new URL("../examples/" + file, import.meta.url), "utf8"));
}

const input = reviewInput.parse({
  previous: await fixture("cricket.json"),
  nextRequirements: await fixture("tournament-requirements.json"),
});
const name = "Cricket net bookings";
const example = startReview(input, name);
const note = "Does the refund apply to tournament bookings?";
const review = decide(example, "R2/T2", { decision: "Needs clarification", note });
const saved = saveReview(review);

test("version 1 resumes the tournament with freshly computed machine results", () => {
  const data = JSON.parse(saved);
  assert.deepEqual(Object.keys(data), ["version", "name", "input", "decisions"]);
  assert.equal(data.version, 1);
  const resumed = resumeReview(data);
  assert.deepEqual(resumed, review);
  assert.notEqual(resumed.comparison, review.comparison);
  assert.equal(saveReview(resumed), saved);
  assert.equal(markdownReport(resumed), markdownReport(review));
});

test("incompatible versions, malformed inputs, extra fields and forged findings are rejected", () => {
  const data = JSON.parse(saved);
  const [entry] = data.decisions;
  assert.throws(() => resumeReview({ ...data, version: 2 }), /Unsupported review version/);
  for (const bad of [null, [], {}, { ...data, name: " " }, { ...data, comparison: {} },
    { ...data, input: { ...data.input, nextRequirements: [null] } },
    { ...data, input: { ...data.input, previous: { ...input.previous, impacts: [] } } },
    ...[{ nextStatus: "exact_quote" }, { note: 5 }, { decision: "Approved" }, { basis: null },
      { basis: { ...entry.basis, previous: entry.basis.proposed } },
    ].map(change => ({ ...data, decisions: [{ ...entry, ...change }] })),
  ]) assert.throws(() => resumeReview(bad));
});

test("duplicate or dangling decisions cannot enter a saved review", () => {
  const data = JSON.parse(saved);
  const [entry] = data.decisions;
  assert.throws(() => resumeReview({ ...data, decisions: [entry, entry] }), /Duplicate/);
  for (const artifactId of ["S1", "T4", "Unknown"]) {
    assert.throws(() => resumeReview({ ...data, decisions: [{ ...entry, artifactId }] }), /no affected pair/);
  }
});

test("changing saved inputs rechecks the quote and drops the stale answer and note", () => {
  const data = JSON.parse(saved);
  data.input.nextRequirements[1].text = "Allow cancellation at least 12 hours before practice.";
  const resumed = resumeReview(data);
  assert.deepEqual([...resumed.stale], ["R2/T2"]);
  assert.equal(progress(resumed).pending, 1);
  assert.ok(!saveReview(resumed).includes(note));
  const report = markdownReport(resumed);
  assert.match(report, /Exact quote → Quote mismatch/);
  assert.match(report, /Reviewer decision\*\* — Pending/);
  assert.ok(!report.includes(note));
});

test("the tournament report separates unchanged evidence, a human question and two original issues", async () => {
  const report = markdownReport(review);
  assert.equal(report, await readFile(new URL("../examples/tournament-review.md", import.meta.url), "utf8"));
  assert.ok(report.startsWith("# SpecReplay review — " + name));
  assert.match(report, /1 requirement change · 1 affected pair · 1 reviewed · 1 unresolved/);
  assert.ok(report.includes("> " + input.previous.requirements[1]!.text + "\n"));
  assert.ok(report.includes("> " + input.nextRequirements[1]!.text));
  assert.match(report, /Test case `T2`.*outside the quoted evidence.*Quote still matches.*Needs clarification/s);
  assert.ok(report.includes("> " + note));
  assert.match(report, /## Existing citation issues.*`T3`.*Quote mismatch.*`T4`.*Unknown requirement/s);
  assert.match(report, /## Unresolved items.*`R2` \/ `T2` — Needs clarification/s);
});

test("reports include new rules, removed rules, all citations and one action per affected pair", () => {
  const copy = structuredClone(input);
  const spec = copy.previous.artifacts[0]!;
  spec.evidence.push(spec.evidence[0]!);
  copy.nextRequirements = [{ id: "R4", text: "Book ahead." }];
  const updated = decide(startReview(copy, name), "R1/S1", { decision: "Update needed", note: "Rewrite." });
  const report = markdownReport(updated);
  assert.match(report, /4 requirement changes · 4 affected pairs · 1 reviewed · 3 unresolved/);
  assert.match(report, /`R1` · removed.*_Removed_.*Specification `S1`.*Citation 2 · Exact quote → Unknown requirement/s);
  assert.match(report, /`R4` · added.*_Not present_.*Book ahead\..*No affected artifacts/s);
  assert.equal(report.match(/Update the specification/g)?.length, 1);
  assert.match(report, /## Required follow-up.*`R1` \/ `S1`/s);
  assert.match(report, /`R2` \/ `T2` — Pending/);
  assert.equal(saveReview(resumeReview(JSON.parse(saveReview(updated)))), saveReview(updated));
});

test("long multiline Markdown, mentions and HTML-like text stay inert in every free text field", () => {
  const attack = "<script>bad</script> & #123\n```\n# heading\n  - list\n![click](https://example.org) @reviewer | ***\r\nWWW.example.org";
  const copy = structuredClone(input);
  copy.previous.requirements[1]!.text = "a".repeat(3500) + attack;
  copy.previous.artifacts[2]!.text = attack;
  copy.previous.artifacts[2]!.evidence[0]!.quote = attack;
  copy.previous.artifacts[4]!.evidence[0]!.quote = attack; // Missing R9, in the historical section.
  copy.nextRequirements[1]!.text = attack;
  const report = markdownReport(decide(startReview(copy, attack), "R2/T2", { decision: "Pending", note: attack }));
  assert.doesNotMatch(report, /<script>|```|\n# heading|!\[click\]|https:|@reviewer|WWW\.example|\*\*\*/);
  assert.equal(report.match(/&lt;script&gt;bad/g)?.length, 7);
  assert.ok(report.includes("a".repeat(3500)));
  assert.ok(report.includes("<br>\n> \\# heading"));
  assert.ok(report.includes("\\| \\*\\*\\*"));
});

test("exports cover an empty queue, completed work and safe filenames", () => {
  const empty = startReview({ ...input, nextRequirements: input.previous.requirements }, name);
  assert.match(markdownReport(empty), /0 affected pairs.*No requirement changes\./s);
  assert.deepEqual(resumeReview(JSON.parse(saveReview(empty))), empty);
  const done = decide(review, "R2/T2", { decision: "Still valid", note: "" });
  assert.match(markdownReport(done), /0 unresolved.*## Unresolved items\n\nNone\./s);
  assert.equal(exportName(name, "md"), "cricket-net-bookings-review.md");
  assert.equal(exportName("../My trace.JSON", "json"), "my-trace-review.json");
  assert.equal(exportName("///", "md"), "specreplay-review.md");
});
