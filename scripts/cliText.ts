import type { auditTrace } from "../src/audit.ts";
import type { ReviewState } from "../src/decisions.ts";

function field(label: string, value: string) {
  return label.padEnd(20) + value;
}

function ids(values: string[]) {
  return values.join(", ") || "none";
}

function citation(link: ReturnType<typeof auditTrace>["links"][number]) {
  return "  " + link.artifactId + " -> " + link.requirementId +
    "  #" + (link.evidenceIndex + 1) + "  " + link.status;
}

export function auditText(report: ReturnType<typeof auditTrace>) {
  return [
    field("Citations", String(report.links.length)),
    ...report.links.map(citation),
    "",
    field("No citations", ids(report.artifactsWithoutEvidence)),
    field("No exact spec", ids(report.requirementsWithoutSpecEvidence)),
    field("No exact test", ids(report.requirementsWithoutTestEvidence)),
    field("Semantic review", report.semanticReview),
  ].join("\n") + "\n";
}

export function reviewText({ name, comparison, pairs }: ReviewState) {
  const { report } = comparison;
  const lines = [
    field("Review", name.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ")),
    field("Changed", ids(report.changed)),
    field("Added", ids(report.added)),
    field("Removed", ids(report.removed)),
    field("Affected pairs", String(pairs.size)),
  ];
  for (const impact of report.impacts) {
    const reason = impact.reason === "requirement_removed" ? "requirement removed" : "source text changed";
    lines.push("", impact.requirementId + "  " + reason,
      field("  Specifications", ids(impact.affectedSpecIds)),
      field("  Tests", ids(impact.affectedTestIds)));
    for (const link of impact.citations) {
      lines.push("  " + link.artifactId + "  #" + (link.evidenceIndex + 1) + "  " +
        link.previousStatus + " -> " + link.nextStatus);
    }
  }
  lines.push("", field("Existing issues", String(report.existingIssues.length)),
    ...report.existingIssues.map(citation), "", field("Semantic review", report.semanticReview));
  return lines.join("\n") + "\n";
}
