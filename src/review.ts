import * as z from "zod/v4";
import { auditInput, auditLink, auditOutput, quoteStatus, requirementList } from "./audit.ts";

export const reviewInput = z.strictObject({
  previous: auditInput,
  nextRequirements: requirementList,
});

const { id, text } = requirementList.element.shape;
const { evidenceIndex, status } = auditLink.shape;
const impactFields = {
  requirementId: id,
  oldText: text,
  affectedSpecIds: z.array(id),
  affectedTestIds: z.array(id),
  citations: z.array(z.strictObject({
    artifactId: id,
    evidenceIndex,
    previousStatus: status.exclude(["unknown_requirement"]),
    nextStatus: status,
  })),
};

const impact = z.discriminatedUnion("reason", [
  z.strictObject({ ...impactFields, reason: z.literal("source_text_changed"), newText: text }),
  z.strictObject({ ...impactFields, reason: z.literal("requirement_removed"), newText: z.null() }),
]);

export const reviewOutput = z.strictObject({
  added: z.array(id),
  removed: z.array(id),
  changed: z.array(id),
  unchanged: z.array(id),
  impacts: z.array(impact),
  existingIssues: z.array(auditLink.extend({ status: status.exclude(["exact_quote"]) })),
  semanticReview: auditOutput.shape.semanticReview,
});

type ReviewInput = z.infer<typeof reviewInput>;
type ReviewReport = z.infer<typeof reviewOutput>;

function byId(a: { id: string }, b: { id: string }) {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function reviewChanges(input: ReviewInput): ReviewReport {
  // Validate before indexing so duplicate IDs cannot silently overwrite a source.
  const { previous, nextRequirements } = reviewInput.parse(input);
  const before = new Map(previous.requirements.toSorted(byId).map(req => [req.id, req.text]));
  const after = new Map(nextRequirements.map(req => [req.id, req.text]));
  const added = [...after.keys()].filter(id => !before.has(id)).sort();
  const removed: string[] = [];
  const changed: string[] = [];
  const unchanged: string[] = [];
  const impacts = new Map<string, z.infer<typeof impact>>();
  const existingIssues: ReviewReport["existingIssues"] = [];

  for (const [requirementId, oldText] of before) {
    const newText = after.get(requirementId);
    if (newText === oldText) {
      unchanged.push(requirementId);
      continue;
    }
    const details = { requirementId, oldText, affectedSpecIds: [], affectedTestIds: [], citations: [] };
    if (newText === undefined) {
      removed.push(requirementId);
      impacts.set(requirementId, { ...details, reason: "requirement_removed", newText: null });
    } else {
      changed.push(requirementId);
      impacts.set(requirementId, { ...details, reason: "source_text_changed", newText });
    }
  }

  for (const artifact of previous.artifacts.toSorted(byId)) {
    const seenRequirements = new Set<string>();
    for (const [evidenceIndex, { requirementId, quote }] of artifact.evidence.entries()) {
      const previousStatus = quoteStatus(before.get(requirementId), quote);
      const reference = { artifactId: artifact.id, evidenceIndex };
      if (previousStatus !== "exact_quote") {
        existingIssues.push({ ...reference, requirementId, status: previousStatus });
      }
      // An old mismatch still names a dependency. An unknown ID had no previous source.
      if (previousStatus === "unknown_requirement") continue;
      const entry = impacts.get(requirementId);
      if (!entry) continue;
      entry.citations.push({
        ...reference,
        previousStatus,
        nextStatus: quoteStatus(after.get(requirementId), quote),
      });
      if (!seenRequirements.has(requirementId)) {
        const ids = artifact.kind === "spec" ? entry.affectedSpecIds : entry.affectedTestIds;
        ids.push(artifact.id);
        seenRequirements.add(requirementId);
      }
    }
  }

  return {
    added, removed, changed, unchanged,
    impacts: [...impacts.values()],
    existingIssues,
    semanticReview: "required",
  };
}
