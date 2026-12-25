import assert from "node:assert/strict";
import test from "node:test";
import { auditInput, auditTrace } from "../src/audit.ts";

const r1 = { id: "R1", text: "Reject overlapping bookings." };
const r2 = { id: "R2", text: "Allow cancellation at least 24 hours before practice." };
const t1 = {
  id: "T1",
  kind: "test",
  text: "A second booking for the same slot must be rejected.",
  evidence: [{ requirementId: "R1", quote: "Reject overlapping bookings." }],
};

function inspect(artifacts: unknown[], requirements = [r1, r2]) {
  return auditTrace(auditInput.parse({ requirements, artifacts }));
}

test("tracks specification and test evidence independently", () => {
  const spec = { ...t1, id: "S1", kind: "spec" };
  const report = inspect([spec]);
  assert.deepEqual(report.requirementsWithoutSpecEvidence, ["R2"]);
  assert.deepEqual(report.requirementsWithoutTestEvidence, ["R1", "R2"]);
});

test("a real quote cannot establish that the expectation is correct", () => {
  const report = inspect([{ ...t1, text: "Refund the player in full." }]);
  assert.equal(report.links[0]?.status, "exact_quote");
  assert.equal(report.semanticReview, "required");
});

test("marks an old quote stale even when the ID stays the same", () => {
  const changed = { ...r1, text: "Allow overlapping bookings." };
  const report = inspect([t1], [changed]);
  assert.equal(report.links[0]?.status, "quote_mismatch");
  assert.deepEqual(report.requirementsWithoutTestEvidence, ["R1"]);
});

test("checks each link against its own source and preserves the evidence index", () => {
  const report = inspect([{ ...t1, evidence: [
    { requirementId: "R1", quote: r2.text },
    { requirementId: "R9", quote: r1.text },
    { requirementId: "R2", quote: "at least 24 hours" },
  ] }]);
  assert.deepEqual(report.links.map(link => [link.evidenceIndex, link.status]), [
    [0, "quote_mismatch"], [1, "unknown_requirement"], [2, "exact_quote"],
  ]);
  assert.deepEqual(report.requirementsWithoutTestEvidence, ["R1"]);
});

test("reports missing evidence and accepts an empty set of artifacts", () => {
  assert.deepEqual(inspect([{ ...t1, evidence: [] }]).artifactsWithoutEvidence, ["T1"]);
  assert.deepEqual(inspect([]).requirementsWithoutTestEvidence, ["R1", "R2"]);
});

test("matches literal text including case and whitespace", () => {
  const evidence = ["reject overlapping", "Reject  overlapping"].map(quote => ({ requirementId: "R1", quote }));
  const report = inspect([{ ...t1, evidence }]);
  assert.deepEqual(report.links.map(link => link.status), ["quote_mismatch", "quote_mismatch"]);
});

test("rejects duplicate source or artifact IDs", () => {
  assert.throws(() => inspect([], [r1, r1]), /Duplicate requirement ID/);
  assert.throws(() => inspect([t1, t1]), /Duplicate artifact ID/);
});

test("rejects blank quotes, empty sources, unknown fields and oversized batches", () => {
  assert.throws(() => inspect([{ ...t1, evidence: [{ requirementId: "R1", quote: "   " }] }]));
  assert.throws(() => inspect([], []));
  assert.throws(() => inspect([{ ...t1, path: "some/path" }]));
  assert.throws(() => inspect(Array.from({ length: 201 }, (_, i) => ({ ...t1, id: "T" + i }))));
});
