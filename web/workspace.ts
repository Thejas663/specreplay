import { auditTrace, quoteStatus } from "../src/audit.ts";
import { reviewChanges } from "../src/review.ts";

export type Snapshots = Parameters<typeof reviewChanges>[0];
export type Artifact = Snapshots["previous"]["artifacts"][number];
export type Change = "changed" | "added" | "removed" | "unchanged";
type Status = ReturnType<typeof quoteStatus>;

export interface Citation {
  index: number;
  quote: string;
  previousStatus: Status;
  nextStatus: Status;
}

export interface LinkedArtifact {
  artifact: Artifact;
  needsReview: boolean;
  citations: Citation[];
}

export interface Rule {
  id: string;
  change: Change;
  previous?: string;
  proposed?: string;
  links: LinkedArtifact[];
}

export function compare(input: Snapshots) {
  const report = reviewChanges(input);
  const audit = auditTrace(input.previous);
  const before = new Map(input.previous.requirements.map(r => [r.id, r.text]));
  const after = new Map(input.nextRequirements.map(r => [r.id, r.text]));
  const artifacts = new Map(input.previous.artifacts.map(a => [a.id, a]));
  const changes = new Map<string, Change>();
  for (const kind of ["added", "removed", "changed", "unchanged"] as const) {
    for (const id of report[kind]) changes.set(id, kind);
  }

  // One artifact can cite several rules, or cite the same rule more than once.
  const affected = new Set<string>();
  const impacts = new Map<string, Map<number, Status>>();
  for (const impact of report.impacts) {
    for (const citation of impact.citations) {
      affected.add(citation.artifactId);
      const indexes = impacts.get(citation.artifactId) ?? new Map<number, Status>();
      indexes.set(citation.evidenceIndex, citation.nextStatus);
      impacts.set(citation.artifactId, indexes);
    }
  }

  function group(links: typeof audit.links) {
    const groups = new Map<string, Map<string, LinkedArtifact>>();
    for (const { artifactId, requirementId, evidenceIndex, status } of links) {
      const artifact = artifacts.get(artifactId);
      const evidence = artifact?.evidence[evidenceIndex];
      if (!artifact || !evidence || evidence.requirementId !== requirementId) {
        throw new Error("Citation does not resolve to the original trace.");
      }
      const next = impacts.get(artifactId)?.get(evidenceIndex);
      const items = groups.get(requirementId) ?? new Map<string, LinkedArtifact>();
      const item: LinkedArtifact = items.get(artifactId) ?? { artifact, needsReview: false, citations: [] };
      item.needsReview ||= next !== undefined;
      item.citations.push({
        index: evidenceIndex,
        quote: evidence.quote,
        previousStatus: status,
        nextStatus: next ?? quoteStatus(after.get(requirementId), evidence.quote),
      });
      items.set(artifactId, item);
      groups.set(requirementId, items);
    }
    return groups;
  }

  const links = group(audit.links);
  const rules: Rule[] = [...before.keys(), ...report.added].map(id => ({
    id,
    change: changes.get(id)!,
    previous: before.get(id),
    proposed: after.get(id),
    links: [...(links.get(id)?.values() ?? [])],
  }));
  return {
    rules,
    issues: group(report.existingIssues),
    issueCount: report.existingIssues.length,
    affectedCount: affected.size,
    changeCount: rules.length - report.unchanged.length,
  };
}

export type Comparison = ReturnType<typeof compare>;

interface IssueGroup {
  id: string;
  rule?: Rule;
  items: LinkedArtifact[];
}

interface IssuePage {
  first: number;
  last: number;
  groups: IssueGroup[];
}

// Keep each artifact's citations together (at most ten). Only split a requirement
// across pages when it cannot fit on an empty page. Exports use the full comparison.
export function issuePages({ issues, rules }: Comparison) {
  const limit = 40;
  const byId = new Map(rules.map(rule => [rule.id, rule]));
  const pages: IssuePage[] = [];
  let count = 0;
  let page: IssuePage | undefined;
  for (const [id, entries] of issues) {
    const items = [...entries.values()];
    const size = items.reduce((sum, item) => sum + item.citations.length, 0);
    let group: IssueGroup | undefined;
    for (const item of items) {
      const needed = !group && size <= limit ? size : item.citations.length;
      if (!page || count - page.first + 1 + needed > limit) {
        page = { first: count + 1, last: count, groups: [] };
        pages.push(page);
        group = undefined;
      }
      if (!group) {
        group = { id, rule: byId.get(id), items: [] };
        page.groups.push(group);
      }
      group.items.push(item);
      count += item.citations.length;
      page.last = count;
    }
  }
  return pages;
}

export function filterRules(rules: Rule[], query: string, changedOnly: boolean) {
  const term = query.trim().toLowerCase();
  return rules.filter(rule =>
    (!changedOnly || rule.change !== "unchanged") &&
    [rule.id, rule.previous, rule.proposed].some(value => value?.toLowerCase().includes(term))
  );
}

export function selectRule(rules: Rule[], preferred?: string) {
  return rules.find(r => r.id === preferred) ?? rules.find(r => r.change !== "unchanged") ?? rules[0];
}

export function quoteLabel({ previousStatus, nextStatus }: Citation, historical = false) {
  if (historical) return previousStatus === "unknown_requirement" ? "Unknown requirement" : "Quote mismatch";
  if (nextStatus === "unknown_requirement") return "Requirement removed";
  if (nextStatus === "quote_mismatch") return "Quote mismatch";
  return previousStatus === "exact_quote" ? "Quote still matches" : "Quote now matches";
}
