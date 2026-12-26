import { diffWordsWithSpace } from "diff";

// Bound token insertions and deletions, independent of device speed.
const maxEditLength = 256;

// This presentation layer must never decide whether a citation needs review.
export function wordDiff(previous = "", proposed = "") {
  const changes = diffWordsWithSpace(previous, proposed, { maxEditLength });
  const pieces = changes ?? [
    { value: previous, added: false, removed: true },
    { value: proposed, added: true, removed: false },
  ].filter(part => part.value.length > 0);
  const fallback = !changes && !!previous && !!proposed;
  return pieces.map(({ value, added, removed }) => {
    // Keep a separating space in the text without painting a sliver at a line wrap.
    const changed = added || removed;
    const prefix = changed && /^ \S/u.test(value) ? " " : "";
    const suffix = changed && /\S $/u.test(value) ? " " : "";
    return {
      value, added, removed, prefix, suffix, fallback,
      highlight: value.slice(prefix.length, value.length - suffix.length),
      whitespace: changed && /^\s+$/u.test(value),
    };
  });
}

export function visibleSpaces(value: string) {
  return value.replaceAll(" ", "·").replaceAll("\t", "⇥").replaceAll("\r", "␍").replaceAll("\n", "↵\n");
}
