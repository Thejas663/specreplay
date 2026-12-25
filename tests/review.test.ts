import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ZodError } from "zod/v4";
import { auditInput, requirementList } from "../src/audit.ts";
import { reviewChanges, reviewInput, reviewOutput } from "../src/review.ts";

const cricket = new URL("../examples/cricket.json", import.meta.url);
const tournament = new URL("../examples/tournament-requirements.json", import.meta.url);
const previous = auditInput.parse(JSON.parse(await readFile(cricket, "utf8")));
const nextRequirements = requirementList.parse(JSON.parse(await readFile(tournament, "utf8")));
const existingIssues = [
  { artifactId: "T3", requirementId: "R3", evidenceIndex: 0, status: "quote_mismatch" },
  { artifactId: "T4", requirementId: "R9", evidenceIndex: 0, status: "unknown_requirement" },
];

test("the tournament exception affects only T2 even though its entire quote survives", () => {
  const report = reviewChanges({ previous, nextRequirements });
  assert.deepEqual(reviewOutput.parse(report), {
    added: [], removed: [], changed: ["R2"], unchanged: ["R1", "R3"],
    impacts: [{
      requirementId: "R2",
      reason: "source_text_changed",
      oldText: "Allow cancellation at least 24 hours before practice.",
      newText: "Allow cancellation at least 24 hours before practice. Tournament bookings are exempt.",
      affectedSpecIds: [],
      affectedTestIds: ["T2"],
      citations: [{ artifactId: "T2", evidenceIndex: 0, previousStatus: "exact_quote", nextStatus: "exact_quote" }],
    }],
    existingIssues,
    semanticReview: "required",
  });
});

test("a changed number makes T2's quote stale without creating a prior issue", () => {
  const revised = previous.requirements.map(req => ({ ...req, text: req.text.replace("24", "12") }));
  const report = reviewChanges({ previous, nextRequirements: revised });
  assert.deepEqual(report.changed, ["R2"]);
  assert.deepEqual(report.impacts[0]?.affectedTestIds, ["T2"]);
  assert.deepEqual(report.impacts[0]?.citations, [
    { artifactId: "T2", evidenceIndex: 0, previousStatus: "exact_quote", nextStatus: "quote_mismatch" },
  ]);
  assert.deepEqual(report.existingIssues, existingIssues);
});

test("removing a rule flags both kinds of dependent artifact and preserves the old source", () => {
  const remaining = previous.requirements.filter(req => req.id !== "R1");
  const report = reviewChanges({ previous, nextRequirements: remaining });
  assert.deepEqual(report.removed, ["R1"]);
  assert.deepEqual(report.unchanged, ["R2", "R3"]);
  assert.deepEqual(report.impacts, [{
    requirementId: "R1",
    reason: "requirement_removed",
    oldText: "Reject overlapping bookings for the same cricket net.",
    newText: null,
    affectedSpecIds: ["S1"],
    affectedTestIds: ["T1"],
    citations: ["S1", "T1"].map(artifactId => ({
      artifactId, evidenceIndex: 0, previousStatus: "exact_quote", nextStatus: "unknown_requirement",
    })),
  }]);
  assert.deepEqual(report.existingIssues, existingIssues);
});

test("an empty next snapshot removes every source, including one with only a broken citation", () => {
  const report = reviewChanges({ previous, nextRequirements: [] });
  assert.deepEqual(report.removed, ["R1", "R2", "R3"]);
  assert.deepEqual([report.added, report.changed, report.unchanged], [[], [], []]);
  assert.deepEqual(report.impacts.map(item => item.affectedTestIds), [["T1"], ["T2"], ["T3"]]);
  assert.ok(report.impacts.every(item => item.newText === null && item.reason === "requirement_removed"));
  assert.deepEqual(report.existingIssues, existingIssues);
});

test("adding a previously unknown ID cannot retroactively validate T4", () => {
  const added = [{ id: "R9", text: "Collect a deposit." }, { id: "R4", text: "Check availability." }];
  const report = reviewChanges({ previous, nextRequirements: [...added, ...previous.requirements] });
  assert.deepEqual(report.added, ["R4", "R9"]);
  assert.deepEqual(report.unchanged, ["R1", "R2", "R3"]);
  assert.deepEqual(report.impacts, []);
  assert.deepEqual(report.existingIssues, existingIssues);
});

test("reordering alone produces no changes and still reports broken citations", () => {
  const report = reviewChanges({ previous, nextRequirements: previous.requirements.toReversed() });
  assert.deepEqual(report, {
    added: [], removed: [], changed: [], unchanged: ["R1", "R2", "R3"],
    impacts: [], existingIssues, semanticReview: "required",
  });
});

test("stable IDs distinguish a rename from a whitespace edit even without citations", () => {
  const original = [{ id: "R1", text: "A rule." }, { id: "R2", text: "Another rule." }];
  const report = reviewChanges({
    previous: { requirements: original, artifacts: [] },
    nextRequirements: [{ id: "r1", text: "A rule." }, { id: "R2", text: "Another  rule." }],
  });
  assert.deepEqual(report.removed, ["R1"]);
  assert.deepEqual(report.added, ["r1"]);
  assert.deepEqual(report.changed, ["R2"]);
  assert.deepEqual(report.impacts.map(item => item.requirementId), ["R1", "R2"]);
  for (const item of report.impacts) {
    assert.deepEqual([item.affectedSpecIds, item.affectedTestIds, item.citations], [[], [], []]);
  }
});

test("repeated and shared citations keep their indexes but queue each artifact once per rule", () => {
  const requirements = [{ id: "R1", text: "Book a court." }, { id: "R2", text: "Pay now." }];
  const evidence = [
    { requirementId: "R1", quote: "Book" },
    { requirementId: "R2", quote: "Pay now." },
    { requirementId: "R1", quote: "a court." },
  ];
  const artifacts = [
    { id: "T2", kind: "test", text: "Book and pay.", evidence },
    { id: "S1", kind: "spec", text: "Book and pay.", evidence },
    { id: "T1", kind: "test", text: "Book only.", evidence: evidence.slice(0, 1) },
  ];
  const report = reviewChanges({
    previous: auditInput.parse({ requirements, artifacts }),
    nextRequirements: [{ id: "R1", text: "Book a net." }],
  });
  const [changed, removed] = report.impacts;
  assert.deepEqual(changed?.affectedSpecIds, ["S1"]);
  assert.deepEqual(changed?.affectedTestIds, ["T1", "T2"]);
  assert.deepEqual(changed?.citations.map(c => [c.artifactId, c.evidenceIndex, c.nextStatus]), [
    ["S1", 0, "exact_quote"], ["S1", 2, "quote_mismatch"], ["T1", 0, "exact_quote"],
    ["T2", 0, "exact_quote"], ["T2", 2, "quote_mismatch"],
  ]);
  assert.deepEqual(removed?.affectedSpecIds, ["S1"]);
  assert.deepEqual(removed?.affectedTestIds, ["T2"]);
  assert.deepEqual(removed?.citations.map(c => c.evidenceIndex), [1, 1]);
});

test("a repaired mismatch stays in the previous findings and still names a dependency", () => {
  const revised = previous.requirements.map(req =>
    req.id === "R3" ? { ...req, text: "Send an SMS to the captain." } : req
  );
  const report = reviewChanges({ previous, nextRequirements: revised });
  assert.deepEqual(report.existingIssues, existingIssues);
  assert.deepEqual(report.impacts[0]?.affectedTestIds, ["T3"]);
  assert.deepEqual(report.impacts[0]?.citations, [
    { artifactId: "T3", evidenceIndex: 0, previousStatus: "quote_mismatch", nextStatus: "exact_quote" },
  ]);
});

test("separate old issues retain their evidence indexes alongside an exact citation", () => {
  const missing = { requirementId: "R9", quote: "Pay a deposit." };
  const mismatch = { requirementId: "R1", quote: "Pay in full." };
  const evidence = [{ requirementId: "R1", quote: "Book" }, mismatch, missing, mismatch];
  const report = reviewChanges({
    previous: {
      requirements: [{ id: "R1", text: "Book a net." }],
      artifacts: [{ id: "S1", kind: "spec", text: "Reserve a net.", evidence }],
    },
    nextRequirements: [],
  });
  assert.deepEqual(report.impacts[0]?.affectedSpecIds, ["S1"]);
  assert.deepEqual(report.impacts[0]?.citations.map(c => c.evidenceIndex), [0, 1, 3]);
  assert.deepEqual(report.existingIssues, [
    { artifactId: "S1", requirementId: "R1", evidenceIndex: 1, status: "quote_mismatch" },
    { artifactId: "S1", requirementId: "R9", evidenceIndex: 2, status: "unknown_requirement" },
    { artifactId: "S1", requirementId: "R1", evidenceIndex: 3, status: "quote_mismatch" },
  ]);
});

test("results are deterministic across input orderings and neither snapshot is mutated", () => {
  const input = structuredClone({ previous, nextRequirements });
  input.previous.requirements.reverse();
  input.previous.artifacts.reverse();
  input.nextRequirements.reverse();
  const original = structuredClone(input);
  const report = reviewChanges(input);
  assert.deepEqual(input, original);
  assert.deepEqual(report, reviewChanges({ previous, nextRequirements }));
  assert.deepEqual(report, reviewChanges(input));
});

test("duplicate IDs are rejected at the correct snapshot and collection", () => {
  const badSources = { ...previous, requirements: [...previous.requirements, ...previous.requirements] };
  const badArtifacts = { ...previous, artifacts: [...previous.artifacts, ...previous.artifacts] };
  const badNext = [...nextRequirements, ...nextRequirements];
  for (const [input, path, message] of [
    [{ previous: badSources, nextRequirements }, ["previous", "requirements"], "Duplicate requirement ID"],
    [{ previous: badArtifacts, nextRequirements }, ["previous", "artifacts"], "Duplicate artifact ID"],
    [{ previous, nextRequirements: badNext }, ["nextRequirements"], "Duplicate requirement ID"],
  ] as const) {
    assert.throws(() => reviewChanges(input), (error: unknown) => {
      assert.ok(error instanceof ZodError);
      assert.deepEqual(error.issues[0]?.path, path);
      assert.equal(error.issues[0]?.message, message);
      return true;
    });
  }
});

test("only the next snapshot may be empty and both boundaries reject malformed data", () => {
  const tooMany = Array.from({ length: 101 }, (_, i) => ({ id: "R" + i, text: "Rule." }));
  for (const input of [
    { previous: { ...previous, requirements: [] }, nextRequirements },
    { previous, nextRequirements: tooMany },
    { previous, nextRequirements: [{ id: "R1", text: " " }] },
    { previous, nextRequirements: [{ id: "R1", text: "Rule.", path: "local" }] },
    { previous, nextRequirements, path: "local" },
    { previous },
  ]) {
    assert.equal(reviewInput.safeParse(input).success, false);
  }
});
