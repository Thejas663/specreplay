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
