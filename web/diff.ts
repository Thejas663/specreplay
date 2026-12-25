import { diffWordsWithSpace } from "diff";

// This presentation layer must never decide whether a citation needs review.
export function wordDiff(previous = "", proposed = "") {
  return diffWordsWithSpace(previous, proposed).map(({ value, added, removed }) => {
    // Keep a separating space in the text without painting a sliver at a line wrap.
    const changed = added || removed;
    const prefix = changed && /^ \S/u.test(value) ? " " : "";
    const suffix = changed && /\S $/u.test(value) ? " " : "";
    return {
      value, added, removed, prefix, suffix,
      highlight: value.slice(prefix.length, value.length - suffix.length),
      whitespace: changed && /^\s+$/u.test(value),
    };
  });
}

export function visibleSpaces(value: string) {
  return value.replaceAll(" ", "·").replaceAll("\t", "⇥").replaceAll("\r", "␍").replaceAll("\n", "↵\n");
}
