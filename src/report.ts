import { pairKey, pending, progress, type ReviewState } from "./decisions.ts";
import type { Citation } from "./comparison.ts";

export const evidence = {
  exact_quote: "Exact quote",
  quote_mismatch: "Quote mismatch",
  unknown_requirement: "Unknown requirement",
};

// Escape untrusted prose before adding our own Markdown. Preserve line breaks and
// indentation without allowing headings, HTML, links, mentions or nested lists.
export function escapeLine(line: string) {
  return line.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/gu, "�")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replace(/[\\`*_{}[\]#|~$!]/gu, "\\$&")
    .replace(/^[+=-]/u, "\\$&").replace(/^(\d+)([.)])/u, "$1\\$2")
    .replaceAll("@", "&#64;").replaceAll(":", "&#58;").replace(/\b(www)\./giu, "$1&#46;")
    .replace(/^[ \t]+/u, spaces => spaces.replaceAll(" ", "&#32;").replaceAll("\t", "&#9;"));
}

function prose(value: string) {
  return value.split(/\r\n?|\n/).map(line => "> " + (escapeLine(line) || "&#8203;")).join("<br>\n");
}

function transition(citation: Citation) {
  const { previousStatus, nextStatus } = citation;
  if (previousStatus === nextStatus) return previousStatus === "exact_quote" ? "Quote still matches" : "Quote mismatch in both versions";
  return `${evidence[previousStatus]} → ${evidence[nextStatus]}`;
}

export function markdownReport(review: ReviewState) {
  const { name, comparison, records } = review;
  const counts = progress(review);
  const unresolved: string[] = [];
  const followUp: string[] = [];
  const lines = [
    "# SpecReplay review — " + escapeLine(name.replace(/[\r\n]+/g, " ")), "",
    "## Review summary", "",
    `${comparison.changeCount} requirement change${comparison.changeCount === 1 ? "" : "s"} · ` +
      `${counts.total} affected pair${counts.total === 1 ? "" : "s"} · ${counts.reviewed} reviewed · ${counts.unresolved} unresolved`, "",
    "| Pending | Still valid | Update needed | Needs clarification |",
    "| ---: | ---: | ---: | ---: |",
    `| ${counts.pending} | ${counts.reviewed - counts.updates - counts.clarification} | ${counts.updates} | ${counts.clarification} |`, "",
    "Each affected requirement–artifact pair counts once. Clarification is reviewed but unresolved. Updates are separate follow-up work.", "",
    "## Requirement changes", "",
  ];
  if (!comparison.changeCount) lines.push("No requirement changes.", "");
  for (const rule of comparison.rules) {
    if (rule.change === "unchanged") continue;
    lines.push(`### \`${rule.id}\` · ${rule.change}`, "",
      "**Original**", "", rule.previous === undefined ? "_Not present_" : prose(rule.previous), "",
      "**Revised**", "", rule.proposed === undefined ? "_Removed_" : prose(rule.proposed), "");
    const affected = rule.links.filter(link => link.needsReview);
    if (!affected.length) lines.push("No affected artifacts.", "");
    for (const { artifact, citations } of affected) {
      const key = pairKey(rule.id, artifact.id);
      const { decision, note } = records.get(key) ?? pending;
      const label = `\`${rule.id}\` / \`${artifact.id}\``;
      if (decision === "Pending") unresolved.push(`- ${label} — Pending. Review the artifact against the proposal.`);
      if (decision === "Needs clarification") unresolved.push(`- ${label} — Needs clarification. Resolve the open question with the requirement owner.`);
      if (decision === "Update needed") followUp.push(`- ${label} — Update the ${artifact.kind === "test" ? "test" : "specification"} and verify its citations.`);
      const reason = rule.change === "removed" ? "The cited requirement was removed." :
        citations.every(c => c.previousStatus === "exact_quote" && c.nextStatus === "exact_quote")
          ? "The requirement changed outside the quoted evidence. Check whether the expected behavior still applies."
          : "The cited requirement changed. Check the expected behavior and supporting evidence.";
      lines.push(`#### ${artifact.kind === "test" ? "Test case" : "Specification"} \`${artifact.id}\``, "",
        prose(artifact.text), "",
        `**Reason for review** — ${reason}`, "",
        "**Machine evidence**", "");
      for (const citation of citations) {
        lines.push(`Citation ${citation.index + 1} · ${transition(citation)}`, "", prose(citation.quote), "");
      }
      lines.push(`**Reviewer decision** — ${decision}`, "");
      if (note) lines.push("**Reviewer note**", "", prose(note), "");
    }
  }

  lines.push("## Existing citation issues", "");
  if (!comparison.issueCount) lines.push("None.", "");
  for (const [id, items] of comparison.issues) {
    for (const { artifact, citations } of items.values()) {
      for (const citation of citations) {
        lines.push(`\`${artifact.id}\` → \`${id}\` · Citation ${citation.index + 1} · ${evidence[citation.previousStatus]}`, "",
          prose(citation.quote), "");
      }
    }
  }
  lines.push("## Unresolved items", "", ...(unresolved.length ? unresolved : ["None."]), "",
    "## Required follow-up", "", ...(followUp.length ? followUp : ["No artifact updates requested."]), "");
  return lines.join("\n");
}
