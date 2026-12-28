import type { Citation, Comparison, LinkedArtifact, Rule } from "../src/comparison.ts";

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

// Explain only this pair's evidence. Other artifacts may have different citation outcomes.
export function reviewReason(id: string, { artifact, citations, needsReview }: LinkedArtifact) {
  if (!needsReview) return;
  const subject = artifact.kind === "test" ? "test" : "specification";
  const count = citations.length;
  if (citations[0]?.nextStatus === "unknown_requirement") {
    return `The proposal removes ${id}. Decide whether to keep, revise or retire this ${subject}.`;
  }
  const exact = citations.filter(c => c.nextStatus === "exact_quote").length;
  const wasExact = citations.filter(c => c.previousStatus === "exact_quote").length;
  if (exact > 0 && exact < count) {
    return `The proposal matches ${exact} of ${count} quotes. Check each citation before deciding whether this ${subject} still applies.`;
  }
  if (!exact) {
    const reason = !wasExact ? `Neither version of ${id} contains the quoted text.`
      : wasExact === count ? `${id} no longer contains the quoted text.`
      : `None of the quotes match the proposal. Some already differed from ${id}.`;
    return `${reason} Check the evidence and the ${subject}'s expected behavior.`;
  }
  if (wasExact < count) {
    const reason = count === 1 ? `The quote now matches ${id}.` : `All quotes now match ${id}, including earlier mismatches.`;
    return `${reason} Check whether the revised rule supports this ${subject}.`;
  }
  return `${id} changed outside the quoted text. Decide whether this ${subject} still applies.`;
}
