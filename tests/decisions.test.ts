import assert from "node:assert/strict";
import test from "node:test";
import { decide, noteLimit, pairKey, pending, progress, revise, startReview } from "../src/decisions.ts";
import { applyEdit } from "../web/input.ts";
import type { Snapshots } from "../src/comparison.ts";

const input: Snapshots = {
  previous: {
    requirements: [{ id: "A", text: "Book a net." }, { id: "B", text: "Pay today." }],
    artifacts: [
      { id: "T", kind: "test", text: "Book and pay.", evidence: [
        { requirementId: "A", quote: "Book" }, { requirementId: "B", quote: "Pay" },
        { requirementId: "A", quote: "Book" }, { requirementId: "Missing", quote: "Cancel" },
      ] },
      { id: "S", kind: "spec", text: "Payment policy.", evidence: [{ requirementId: "B", quote: "Pay" }] },
    ],
  },
  nextRequirements: [{ id: "A", text: "Book two nets." }],
};
const a = pairKey("A", "T");
const b = pairKey("B", "T");
const s = pairKey("B", "S");
const review = startReview(input, "Bookings");
const valid = { decision: "Still valid", note: "Checked." } as const;
const answered = decide(decide(decide(review, a, valid), b,
  { decision: "Needs clarification", note: "Which day?" }), s, { decision: "Update needed", note: "" });

test("progress counts pairs once, separates follow-up, and keeps clarification unresolved", () => {
  assert.equal(review.comparison.affectedCount, 2);
  assert.equal(review.comparison.issueCount, 1);
  assert.deepEqual(progress(review), { total: 3, reviewed: 0, pending: 3, updates: 0, clarification: 0, unresolved: 3 });
  assert.deepEqual(progress(answered), { total: 3, reviewed: 3, pending: 0, updates: 1, clarification: 1, unresolved: 1 });
  assert.equal(progress(decide(answered, b, valid)).unresolved, 0);
  assert.equal(review.records.size, 0);
  assert.equal(answered.comparison, review.comparison);
});

test("edit, note-only pending and clear leave evidence and unrelated work unchanged", () => {
  const modified = decide(answered, a, { ...pending, note: "Read again." });
  assert.equal(modified.records.get(a)?.note, "Read again.");
  assert.equal(progress(modified).pending, 1);
  const cleared = decide(modified, a, pending);
  assert.ok(!cleared.records.has(a));
  assert.equal(cleared.records.get(b), answered.records.get(b));
  assert.deepEqual(cleared.comparison, startReview(input, "Bookings").comparison);
  assert.throws(() => decide(review, "Missing/T", valid), /affected/);
  assert.throws(() => decide(review, a, { ...valid, note: "x".repeat(noteLimit + 1) }));
});

for (const [label, change, keys] of [
  ["original requirement", (x: Snapshots) => { x.previous.requirements[0]!.text += " Now."; }, [a]],
  ["proposed requirement", (x: Snapshots) => { x.nextRequirements[0]!.text += " Now."; }, [a]],
  ["artifact text", (x: Snapshots) => { x.previous.artifacts[0]!.text += " Now."; }, [a, b]],
  ["artifact kind", (x: Snapshots) => { x.previous.artifacts[0]!.kind = "spec"; }, [a, b]],
  ["quote", (x: Snapshots) => { x.previous.artifacts[0]!.evidence[0]!.quote = "net"; }, [a]],
  ["duplicate removal", (x: Snapshots) => { x.previous.artifacts[0]!.evidence.splice(2, 1); }, [a]],
] as const) {
  test(`changing ${label} resets only dependent decisions and clears stale notes`, () => {
    const changed = structuredClone(input);
    change(changed);
    const next = revise(answered, changed);
    assert.deepEqual([...next.stale], keys);
    for (const key of next.pairs.keys()) {
      if (next.stale.has(key)) assert.equal(next.records.get(key), undefined);
      else assert.deepEqual(next.records.get(key), answered.records.get(key));
    }
    assert.deepEqual([...revise(next, input).stale], keys);
    assert.ok(!decide(next, a, valid).stale.has(a));
  });
}

test("reordering evidence and changing an unrelated missing reference keep decisions", () => {
  const changed = structuredClone(input);
  changed.previous.artifacts[0]!.evidence.reverse();
  changed.previous.artifacts[0]!.evidence[0]!.quote = "Other unknown";
  assert.deepEqual(revise(answered, changed).records, answered.records);
});

test("removal invalidates a decision and restoration cannot resurrect it", () => {
  const removed = revise(answered, applyEdit(input, { kind: "remove", id: "A" }));
  assert.ok(removed.stale.has(a));
  assert.equal(removed.pairs.get(a)?.basis.proposed, null);
  const restored = revise(decide(removed, a, valid), applyEdit(removed.input, { kind: "restore", id: "A" }));
  assert.ok(!restored.pairs.has(a));
  assert.ok(!revise(restored, removed.input).records.has(a));
  assert.equal(restored.records.get(b)?.note, "Which day?");
});
