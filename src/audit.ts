import * as z from "zod/v4";

const id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/);
const nonBlank = z.string().min(1).max(4000).regex(/\S/);
const requirement = z.strictObject({ id, text: nonBlank });
const evidence = z.strictObject({ requirementId: id, quote: nonBlank });
const artifact = z.strictObject({
  id,
  kind: z.enum(["spec", "test"]),
  text: nonBlank,
  evidence: z.array(evidence).max(10),
});

function uniqueIds(items: { id: string }[]) {
  return new Set(items.map(item => item.id)).size === items.length;
}

export const requirementList = z.array(requirement).max(100).refine(uniqueIds, "Duplicate requirement ID");

export const auditInput = z.strictObject({
  requirements: requirementList.min(1),
  artifacts: z.array(artifact).max(200).refine(uniqueIds, "Duplicate artifact ID"),
});

export const auditLink = z.strictObject({
  artifactId: id,
  requirementId: id,
  evidenceIndex: z.number().int().nonnegative(),
  status: z.enum(["exact_quote", "unknown_requirement", "quote_mismatch"]),
});

export const auditOutput = z.strictObject({
  links: z.array(auditLink),
  artifactsWithoutEvidence: z.array(id),
  requirementsWithoutSpecEvidence: z.array(id),
  requirementsWithoutTestEvidence: z.array(id),
  semanticReview: z.literal("required"),
});

type Trace = z.infer<typeof auditInput>;
type Report = z.infer<typeof auditOutput>;

export function quoteStatus(source: string | undefined, quote: string): z.infer<typeof auditLink.shape.status> {
  if (source === undefined) return "unknown_requirement";
  return source.includes(quote) ? "exact_quote" : "quote_mismatch";
}

// The caller validates the complete trace once at the boundary.
export function auditTrace(trace: Trace): Report {
  const sources = new Map(trace.requirements.map(req => [req.id, req.text]));
  const linked = { spec: new Set<string>(), test: new Set<string>() };
  const links: Report["links"] = [];
  const artifactsWithoutEvidence: string[] = [];

  for (const item of trace.artifacts) {
    if (item.evidence.length === 0) artifactsWithoutEvidence.push(item.id);
    for (const [evidenceIndex, citation] of item.evidence.entries()) {
      const { requirementId, quote } = citation;
      const status = quoteStatus(sources.get(requirementId), quote);
      links.push({ artifactId: item.id, requirementId, evidenceIndex, status });
      if (status === "exact_quote") linked[item.kind].add(requirementId);
    }
  }

  const ids = [...sources.keys()];
  return {
    links,
    artifactsWithoutEvidence,
    requirementsWithoutSpecEvidence: ids.filter(key => !linked.spec.has(key)),
    requirementsWithoutTestEvidence: ids.filter(key => !linked.test.has(key)),
    semanticReview: "required",
  };
}
