import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { visibleSpaces, wordDiff } from "../web/diff.ts";
import { applyEdit, editText, importPair, readJson } from "../web/input.ts";
import { compare, type Snapshots } from "../src/comparison.ts";
import { filterRules, issuePages, quoteLabel, reviewReason, selectRule } from "../web/workspace.ts";

const file = (data: unknown) => new File([JSON.stringify(data)], "data.json");
const original = await readFile(new URL("../examples/cricket.json", import.meta.url), "utf8");
const tournament = await readFile(new URL("../examples/tournament-requirements.json", import.meta.url), "utf8");
const trace = new File([original], "cricket.json");
const example = await importPair(trace, new File([tournament], "proposal.json"));

function reason(quotes: string[], next: string | null = "Open on Tuesday.", kind: "spec" | "test" = "test") {
  const id = "R7";
  const view = compare({
    previous: {
      requirements: [{ id, text: "Open on Monday." }],
      artifacts: [{ id: "A", kind, text: "Check opening hours.",
        evidence: quotes.map(quote => ({ requirementId: id, quote })) }],
    },
    nextRequirements: next === null ? [] : [{ id, text: next }],
  });
  return reviewReason(id, view.rules[0]!.links[0]!);
}

test("only affected pairs get guidance, even when their quotes survive", () => {
  assert.equal(reason(["Open"], "Open on Monday."), undefined);
  assert.match(reason(["Open", "Open"])!, /R7 changed outside the quoted text.*this test/);
});

test("new and pre-existing mismatches explain different evidence histories", () => {
  assert.match(reason(["Monday"])!, /R7 no longer contains/);
  assert.match(reason(["Closed"])!, /Neither version of R7/);
  assert.match(reason(["Monday", "Closed"])!, /None of the quotes match.*Some already differed/);
});

test("repaired citations still ask for a human check", () => {
  assert.match(reason(["Tuesday"])!, /now matches R7.*supports this test/);
  assert.match(reason(["Open", "Tuesday"])!, /All quotes now match.*earlier mismatches/);
});

test("mixed quotes are counted per artifact without implying a decision", () => {
  assert.match(reason(["Open", "Monday", "Tuesday"], "Open on Tuesday.", "spec")!,
    /matches 2 of 3 quotes.*each citation.*specification/);
});

test("removal guidance applies even if the original quote was already mismatched", () => {
  assert.match(reason(["Closed"], null, "spec")!, /removes R7.*retire this specification/);
});

test("the initial selection, distinct count and surviving citation come from the fixture pair", () => {
  const view = compare(example);
  const current = selectRule(view.rules)!;
  assert.equal(current.id, "R2");
  assert.deepEqual([view.changeCount, view.affectedCount, view.issueCount], [1, 1, 2]);
  assert.deepEqual(current.links.map(item => item.artifact.id), ["T2"]);
  assert.equal(quoteLabel(current.links[0]!.citations[0]!), "Quote still matches");
  assert.deepEqual([...view.issues.keys()], ["R3", "R9"]);
  assert.equal(view.issues.get("R9")?.get("T4")?.citations[0]?.quote, "Collect a deposit.");
});

test("editing a number and restoring the source updates the queue without mutating either fixture", () => {
  const updated = applyEdit(example, { kind: "edit", id: "R2", text: "Allow cancellation at least 12 hours before practice." });
  const linked = selectRule(compare(updated).rules)!.links[0]!;
  assert.equal(quoteLabel(linked.citations[0]!), "Quote mismatch");
  assert.ok(linked.needsReview);
  const restored = compare(applyEdit(updated, { kind: "restore", id: "R2" }));
  assert.deepEqual([restored.changeCount, restored.affectedCount, restored.issueCount], [0, 0, 2]);
  assert.equal(restored.rules[1]?.links[0]?.needsReview, false);
  assert.deepEqual(updated.previous, JSON.parse(original));
  assert.deepEqual(example.nextRequirements, JSON.parse(tournament));
});

test("an artifact counts once across rules and retains repeated evidence in the original order", () => {
  const input: Snapshots = {
    previous: {
      requirements: [{ id: "A", text: "Book a court." }, { id: "B", text: "Pay now." }],
      artifacts: [{ id: "S", kind: "spec", text: "Book and pay.", evidence: [
        { requirementId: "A", quote: "Book" }, { requirementId: "B", quote: "Pay" },
        { requirementId: "A", quote: "court." }, { requirementId: "A", quote: "net." },
      ] }],
    },
    nextRequirements: [{ id: "A", text: "Book a net." }],
  };
  const view = compare(input);
  assert.equal(view.affectedCount, 1);
  assert.equal(view.rules[0]?.links.length, 1);
  assert.deepEqual(view.rules[0]?.links[0]?.citations.map(c => [c.index, c.quote, quoteLabel(c)]), [
    [0, "Book", "Quote still matches"], [2, "court.", "Quote mismatch"], [3, "net.", "Quote now matches"],
  ]);
  const prior = view.issues.get("A")!.get("S")!.citations[0]!;
  assert.equal(quoteLabel(prior, true), "Quote mismatch");
  assert.equal(quoteLabel(view.rules[1]!.links[0]!.citations[0]!), "Requirement removed");
});

test("previous unknown sources stay historical after adding a matching proposal", () => {
  const view = compare(applyEdit(example, { kind: "add", id: "R9", text: "Collect a deposit." }));
  const link = view.issues.get("R9")!.get("T4")!;
  assert.equal(quoteLabel(link.citations[0]!, true), "Unknown requirement");
  assert.equal(link.needsReview, false);
  assert.equal(view.affectedCount, 1);
});

test("empty and small issue lists retain historical grouping and missing references", () => {
  const clean = { ...example, previous: { ...example.previous, artifacts: [] } };
  assert.deepEqual(issuePages(compare(clean)), []);
  const pages = issuePages(compare(example));
  assert.equal(pages.length, 1);
  assert.deepEqual(pages[0]?.groups.map(g => [g.id, g.rule?.id, g.items[0]?.artifact.id]),
    [["R3", "R3", "T3"], ["R9", undefined, "T4"]]);
});

test("all 2,000 historical citations appear exactly once in order with repeated evidence kept together", () => {
  const artifacts = Array.from({ length: 200 }, (_, i) => ({
    id: "T" + i, kind: "test" as const, text: "Check booking.",
    evidence: Array.from({ length: 10 }, (_, j) => ({
      requirementId: j < 7 ? "R1" : "Missing", quote: "No such passage.",
    })),
  }));
  const view = compare({ ...example, previous: { ...example.previous, artifacts } });
  const pages = issuePages(view);
  const ordered = [...view.issues.values()].flatMap(items => [...items.values()]);
  assert.equal(view.issueCount, 2000);
  assert.equal(pages[0]?.first, 1);
  assert.equal(pages.at(-1)?.last, 2000);
  assert.deepEqual(pages.flatMap(p => p.groups.flatMap(group => group.items)), ordered);
  for (const [index, page] of pages.entries()) {
    const total = page.groups.flatMap(g => g.items).reduce((n, item) => n + item.citations.length, 0);
    assert.ok(total > 0 && total <= 40);
    assert.equal(page.last - page.first + 1, total);
    if (index) assert.equal(page.first, pages[index - 1]!.last + 1);
    for (const group of page.groups) {
      assert.ok(group.items.every(item => item.citations.length === (group.id === "R1" ? 7 : 3)));
    }
  }
});

test("a requirement that fits on a single page starts a new page if space runs out", () => {
  const artifacts = Array.from({ length: 5 }, (_, i) => ({
    id: "T" + i, kind: "test" as const, text: "Example",
    evidence: Array.from({ length: 10 }, (_, j) => ({ requirementId: j < 7 ? "R1" : "R2", quote: "Missing" })),
  }));
  const pages = issuePages(compare({ ...example, previous: { ...example.previous, artifacts } }));
  assert.deepEqual(pages.map(p => [p.first, p.last, p.groups.map(g => g.id)]),
    [[1, 35, ["R1"]], [36, 50, ["R2"]]]);
});

test("search covers both snapshots and the changed filter includes additions and removals", () => {
  const removed = applyEdit(example, { kind: "remove", id: "R1" });
  const input = applyEdit(removed, { kind: "add", id: "R4", text: "New rule." });
  const { rules } = compare(input);
  const changes = filterRules(rules, "", true);
  assert.deepEqual(changes.map(r => r.change), ["removed", "changed", "added"]);
  assert.equal(changes[2]?.links.length, 0);
  assert.equal(selectRule(changes, "R3")?.id, "R1");
  assert.equal(filterRules(rules, "OVERLAP", false)[0]?.id, "R1");
  assert.equal(filterRules(rules, " Tournament ", false)[0]?.id, "R2");
  assert.equal(filterRules(rules, "r3", false)[0]?.id, "R3");
  assert.equal(selectRule(filterRules(rules, "missing", true)), undefined);
});

test("an empty proposal removes every rule and any original can be restored", async () => {
  const removed = await importPair(trace, file([]));
  const view = compare(removed);
  assert.ok(view.rules.every(r => r.change === "removed" && r.proposed === undefined));
  assert.equal(view.affectedCount, 4);
  assert.equal(compare(applyEdit(removed, { kind: "restore", id: "R1" })).changeCount, 2);
});

test("an invalid pair rejects with the failing file or field before state can be replaced", async () => {
  await assert.rejects(importPair(trace, file([...example.nextRequirements, ...example.nextRequirements])),
    /nextRequirements.*Duplicate requirement ID/);
  await assert.rejects(importPair(trace, file([{ id: "R1", text: " " }])), /nextRequirements\[0\].text/);
  await assert.rejects(importPair(new File(["{"], "bad.json"), file([])), /Previous trace.*invalid JSON/);
  await assert.rejects(importPair(trace, new File(["not-json"], "bad.json")), /Proposed requirements.*invalid JSON/);
  await assert.rejects(importPair(file({ requirements: [] }), file([])), /previous.requirements/);
});

test("different malformed bytes cannot collapse to the same requirement text", async () => {
  const bad = (byte: number) => new File(['[{"id":"R","text":"Caf', Uint8Array.of(byte), '"}]'], "bad.json");
  const first = bad(0xe9);
  const second = bad(0xe8);
  assert.equal(await first.text(), await second.text());
  for (const proposal of [first, second, bad(0x80)]) {
    await assert.rejects(importPair(trace, proposal), /Proposed requirements.*invalid UTF-8.*bad.json/);
  }
});

test("valid UTF-8 with a BOM, emoji and a literal replacement character preserves evidence", async () => {
  const text = "Résumé · ಕನ್ನಡ · 日本語 🏏 � e\u0301";
  const previous = {
    requirements: [{ id: "R", text }],
    artifacts: [{ id: "T", kind: "test", text, evidence: [{ requirementId: "R", quote: text }] }],
  };
  const bom = (data: unknown) => new File(["\uFEFF", JSON.stringify(data)], "unicode.json");
  const input = await importPair(bom(previous), bom(previous.requirements));
  assert.deepEqual(input, { previous, nextRequirements: previous.requirements });
  assert.equal(compare(input).rules[0]?.links[0]?.citations[0]?.previousStatus, "exact_quote");
});

test("an unreadable file reports a read failure separately from decoding and syntax errors", async () => {
  const unreadable = file({});
  Object.defineProperty(unreadable, "arrayBuffer", { value: async () => { throw new Error("Read failed"); } });
  await assert.rejects(readJson(unreadable, "Saved review"), /Saved review.*unable to read data.json/);
  await assert.rejects(readJson(new File(["{"], "bad.json"), "Saved review"), /Saved review.*invalid JSON/);
});

test("local edits reject invalid IDs, duplicates, deleted IDs and blank text", () => {
  assert.throws(() => applyEdit(example, { kind: "add", id: "R2", text: "New" }), /already exists/);
  assert.throws(() => applyEdit(example, { kind: "add", id: "Bad ID", text: "New" }), /nextRequirements\[3\].id/);
  assert.throws(() => applyEdit(example, { kind: "edit", id: "R2", text: " " }), /nonblank/);
  const removed = applyEdit(example, { kind: "remove", id: "R2" });
  assert.throws(() => applyEdit(removed, { kind: "add", id: "R2", text: "New" }), /Restore/);
});

test("an edit on another line preserves mixed endings and exact multiline evidence", () => {
  const quote = "First.\r\nSecond.";
  const initial = quote + "\nThird.\r\nLast.";
  const edited = editText(initial, "First.\nSecond.\nUpdated.\nLast.", 23);
  assert.equal(edited, quote + "\nUpdated.\r\nLast.");
  assert.equal(editText(initial, "First.\nSecond.\nThird.\nLast.", 0), initial);
  assert.equal(editText("One\nTwo", "One\nTwo more", 12), "One\nTwo more");
});

test("inserted breaks follow the first existing ending or default to LF", () => {
  assert.equal(editText("One", "One\nTwo", 7), "One\nTwo");
  const mixed = "One\r\nTwo\nThree";
  const added = editText(mixed, "One\nTwo\nNew\nThree", 12);
  assert.equal(added, "One\r\nTwo\nNew\r\nThree");
  assert.equal(editText(added, "One\nTwo\nThree", 8), mixed);
  assert.equal(editText(mixed, "One\nThree", 4), "One\r\nThree");
});

test("the caret distinguishes edits to repeated identical lines with different endings", () => {
  const source = "Same\r\nSame\nEnd";
  assert.equal(editText(source, "Same\nEnd", 0), "Same\nEnd");
  assert.equal(editText(source, "Same\nEnd", 5), "Same\r\nEnd");
  assert.equal(editText(source, "Same\nSame\nSame\nEnd", 10), "Same\r\nSame\r\nSame\nEnd");
  assert.equal(editText(source, "Same\nSame\nSame\nEnd", 15), "Same\r\nSame\nSame\r\nEnd");
});

test("the visual diff marks only the exception and handles punctuation and repeated words", () => {
  const { previous, proposed } = selectRule(compare(example).rules)!;
  const diff = wordDiff(previous, proposed);
  assert.deepEqual(diff.filter(p => p.added || p.removed).map(p => p.highlight), ["Tournament bookings are exempt."]);
  const repeat = wordDiff("Book now now.", "Book now!");
  assert.equal(repeat.filter(p => p.removed).map(p => p.value).join(""), " now.");
  assert.equal(repeat.find(p => p.added)?.value, "!");
});

test("visual diffs preserve both source strings and make changed whitespace visible", () => {
  for (const [before, after] of [
    ["A B", "A  B"], ["A\tB", "A\nB"], ["", "Only new."], ["Removed.", ""],
    ["x".repeat(4000), "y".repeat(4000)], ["A B A B", "A A B"],
  ] as const) {
    const parts = wordDiff(before, after);
    assert.equal(parts.filter(p => !p.added).map(p => p.value).join(""), before);
    assert.equal(parts.filter(p => !p.removed).map(p => p.value).join(""), after);
  }
  assert.equal(wordDiff("A B", "A  B").filter(p => p.whitespace).length, 2);
  assert.equal(visibleSpaces("  \t\n"), "··⇥↵\n");
});

test("small edits retain word highlights even near the text limit", () => {
  const old = "Check the booking. ".repeat(208);
  const parts = wordDiff(old, old + "Tournament bookings are exempt.");
  assert.ok(parts.every(part => !part.fallback));
  assert.deepEqual(parts.filter(part => part.added).map(part => part.value), ["Tournament bookings are exempt."]);
});

test("expensive replacements fall back deterministically without losing either source", () => {
  for (const [before, after] of [
    ["a!".repeat(2000), "b?".repeat(2000)],
    ["予約 🏏\r\n".repeat(400), "ಕನ್ನಡ\nCafé\t".repeat(300)],
  ] as const) {
    const parts = wordDiff(before, after);
    assert.deepEqual(parts.map(p => [p.fallback, p.removed, p.added]), [[true, true, false], [true, false, true]]);
    assert.equal(parts.filter(p => !p.added).map(p => p.value).join(""), before);
    assert.equal(parts.filter(p => !p.removed).map(p => p.value).join(""), after);
    assert.deepEqual(wordDiff(before, after), parts);
  }
});

test("large additions and removals stay one-sided", () => {
  const text = "a!".repeat(2000);
  for (const addition of [false, true]) {
    const parts = addition ? wordDiff("", text) : wordDiff(text, "");
    assert.deepEqual(parts.map(p => [p.value, p.added, p.removed, p.fallback]), [[text, addition, !addition, false]]);
  }
});
