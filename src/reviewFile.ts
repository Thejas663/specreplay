import * as z from "zod/v4";
import { reviewInput } from "./review.ts";
import { reconcile, recordSchema, startReview, type ReviewState } from "./decisions.ts";

export const reviewName = z.string().max(512).regex(/\S/);

const reviewFile = z.strictObject({
  version: z.literal(1),
  name: reviewName,
  input: reviewInput,
  decisions: z.array(recordSchema).max(2000),
});

export function saveReview(review: ReviewState) {
  const decisions = [];
  for (const key of review.pairs.keys()) {
    const entry = review.records.get(key);
    if (entry) decisions.push(entry);
  }
  return JSON.stringify(reviewFile.parse({ version: 1, name: review.name, input: review.input, decisions }), null, 2) + "\n";
}

export function resumeReview(data: unknown): ReviewState {
  const result = reviewFile.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0]!;
    if (issue.path[0] === "version") throw new Error("Unsupported review version. Choose a version 1 review JSON file.");
    throw new Error(`Invalid review at ${issue.path.join(".") || "root"} — ${issue.message}`);
  }
  const { input, name, decisions } = result.data;
  for (const { basis } of decisions) {
    if (basis.previous === basis.proposed) throw new Error("A decision cannot refer to an unchanged requirement.");
  }
  // Rebuild the queue and all machine findings before accepting any human work.
  return reconcile(startReview(input, name), decisions, "resume");
}

export function exportName(name: string, extension: "md" | "json") {
  const slug = name.replace(/\.json$/i, "").normalize("NFKC").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 64).replace(/^-+|-+$/g, "");
  return `${slug || "specreplay"}-review.${extension}`;
}
