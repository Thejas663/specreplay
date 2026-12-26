import type { ReviewState } from "../src/decisions.ts";
import { escapeLine, evidence } from "../src/report.ts";
import type { Revisions } from "./gitTrace.ts";

// Limit source characters before escaping so entities and Unicode are never split.
function preview(value: string | undefined) {
  if (value === undefined) return "—";
  const chars = Array.from(value);
  const line = chars.slice(0, 120).join("").replaceAll("\r", "\\r").replaceAll("\n", "\\n")
    .replaceAll("\t", "\\t").replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, "�");
  return escapeLine(line) + (chars.length > 120 ? `… (+${chars.length - 120} characters)` : "");
}

export function impactSummary({ comparison, pairs }: ReviewState, { base, head, trace }: Revisions) {
  const { report, rules, changeCount } = comparison;
  const { added, removed, changed, impacts, existingIssues } = report;
  const specs = new Set(impacts.flatMap(item => item.affectedSpecIds));
  const tests = new Set(impacts.flatMap(item => item.affectedTestIds));
  const status = !changeCount ? "No requirement changes" :
    !pairs.size ? "Changes with no previously linked artifacts" : "Human review required";
  // Trace paths, SHAs and IDs have restricted alphabets. Only prose needs escaping.
  const lines = [
    "## SpecReplay · " + status, "",
    "`" + trace + "` · `" + base.slice(0, 12) + "` → `" + head.slice(0, 12) + "`", "",
    `Changed ${changed.length} · Added ${added.length} · Removed ${removed.length}`, "",
    `Affected specifications ${specs.size} · Tests ${tests.size} · Distinct pairs ${pairs.size}`, "",
  ];

  function table<T>(heading: string, columns: string[], items: T[], limit: number, row: (item: T) => string[]) {
    if (!items.length) return;
    const line = (cells: string[]) => "| " + cells.join(" | ") + " |";
    lines.push("### " + heading, "", line(columns), line(columns.map(() => "---")));
    for (const item of items.slice(0, limit)) lines.push(line(row(item)));
    lines.push("");
    if (items.length > limit) lines.push(`${items.length - limit} more rows omitted. Full details in the local review JSON.`, "");
  }

  table("Requirement changes", ["ID", "Change", "Previous", "Revised"],
    rules.filter(rule => rule.change !== "unchanged"), 10, rule =>
      ["`" + rule.id + "`", rule.change, preview(rule.previous), preview(rule.proposed)]);

  const citations = impacts.flatMap(impact => impact.citations.map(link => ({ impact, link })));
  table("Affected citations", ["Requirement", "Artifact", "Citation", "Reason", "Before", "After"],
    citations, 12, ({ impact, link }) => [
      "`" + impact.requirementId + "`", "`" + link.artifactId + "`", String(link.evidenceIndex + 1),
      impact.reason === "requirement_removed" ? "Requirement removed" : "Text changed",
      evidence[link.previousStatus], evidence[link.nextStatus],
    ]);

  table("Historical citation issues", ["Requirement", "Artifact", "Citation", "Baseline status"],
    existingIssues, 8, issue => ["`" + issue.requirementId + "`", "`" + issue.artifactId + "`",
      String(issue.evidenceIndex + 1), evidence[issue.status]]);
  lines.push("**Semantic review required.** Exact quotes confirm text only. Check expected behavior and uncited dependencies.", "");
  return lines.join("\n");
}
