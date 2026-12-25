import * as z from "zod/v4";
import { auditInput, requirementList } from "../src/audit.ts";
import { compare, type Comparison, type Snapshots } from "./workspace.ts";

export const choices = ["Pending", "Still valid", "Update needed", "Needs clarification"] as const;
export const noteLimit = 2000;
const { id, text } = requirementList.element.shape;
const decision = z.strictObject({ decision: z.enum(choices), note: z.string().max(noteLimit) });

// Store the exact facts a reviewer saw. No digest, timestamp or machine verdict is needed.
const pair = z.strictObject({
  requirementId: id,
  artifactId: id,
  basis: z.strictObject({
    previous: text,
    proposed: text.nullable(),
    kind: auditInput.shape.artifacts.element.shape.kind,
    artifactText: text,
    quotes: z.array(text).min(1).max(10),
  }),
});
export const recordSchema = pair.extend(decision.shape);
export type Decision = z.infer<typeof decision>;
type Pair = z.infer<typeof pair>;
type RecordEntry = z.infer<typeof recordSchema>;
export const pending: Decision = { decision: "Pending", note: "" };

export interface ReviewState {
  name: string;
  input: Snapshots;
  comparison: Comparison;
  pairs: ReadonlyMap<string, Pair>;
  records: ReadonlyMap<string, RecordEntry>;
  stale: ReadonlySet<string>;
}

// The shared ID schema excludes slashes.
export function pairKey(requirementId: string, artifactId: string) {
  return requirementId + "/" + artifactId;
}

export function startReview(input: Snapshots, name: string): ReviewState {
  const comparison = compare(input);
  const pairs = new Map<string, Pair>();
  for (const rule of comparison.rules) {
    for (const link of rule.links) {
      if (!link.needsReview || rule.previous === undefined) continue;
      const { artifact } = link;
      pairs.set(pairKey(rule.id, artifact.id), {
        requirementId: rule.id,
        artifactId: artifact.id,
        basis: {
          previous: rule.previous,
          proposed: rule.proposed ?? null,
          kind: artifact.kind,
          artifactText: artifact.text,
          // Only this rule's citations matter. Reordering is harmless, multiplicity is significant.
          quotes: link.citations.map(c => c.quote).sort(),
        },
      });
    }
  }
  return { name, input, comparison, pairs, records: new Map(), stale: new Set() };
}

export function decide(review: ReviewState, key: string, value: Decision): ReviewState {
  const target = review.pairs.get(key);
  if (!target) throw new Error("Select an affected requirement and artifact.");
  const entry = decision.parse(value);
  const records = new Map(review.records);
  if (entry.decision === "Pending" && !entry.note) records.delete(key);
  else records.set(key, { ...target, ...entry });
  const stale = new Set(review.stale);
  stale.delete(key);
  return { ...review, records, stale };
}

function sameBasis(a: Pair["basis"], b: Pair["basis"]) {
  return a.previous === b.previous && a.proposed === b.proposed &&
    a.kind === b.kind && a.artifactText === b.artifactText &&
    a.quotes.length === b.quotes.length && a.quotes.every((quote, i) => quote === b.quotes[i]);
}

// A saved file may only refer to current pairs. A live edit can remove pairs altogether.
export function reconcile(target: ReviewState, entries: Iterable<RecordEntry>, mode: "resume" | "edit"): ReviewState {
  const records = new Map<string, RecordEntry>();
  const stale = new Set<string>();
  for (const entry of entries) {
    const key = pairKey(entry.requirementId, entry.artifactId);
    const current = target.pairs.get(key);
    if (!current) {
      if (mode === "resume") throw new Error(`Review entry ${key} has no affected pair.`);
      continue;
    }
    if (records.has(key) || stale.has(key)) throw new Error(`Duplicate review entry for ${key}.`);
    if (sameBasis(current.basis, entry.basis)) {
      records.set(key, { ...current, decision: entry.decision, note: entry.note });
    } else {
      stale.add(key);
    }
  }
  return { ...target, records, stale };
}

export function revise(review: ReviewState, input: Snapshots, name = review.name): ReviewState {
  const next = reconcile(startReview(input, name), review.records.values(), "edit");
  const stale = new Set(next.stale);
  for (const key of review.stale) if (next.pairs.has(key)) stale.add(key);
  return { ...next, stale };
}

export function progress(review: ReviewState) {
  const total = review.pairs.size;
  let reviewed = 0, updates = 0, clarification = 0;
  for (const { decision } of review.records.values()) {
    if (decision !== "Pending") reviewed++;
    if (decision === "Update needed") updates++;
    if (decision === "Needs clarification") clarification++;
  }
  const pending = total - reviewed;
  return { total, reviewed, pending, updates, clarification, unresolved: pending + clarification };
}
