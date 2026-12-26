import type { ZodError } from "zod/v4";
import { requirementList } from "../src/audit.ts";
import { reviewInput } from "../src/review.ts";
import type { Snapshots } from "../src/comparison.ts";

function validationMessage(error: ZodError, collection = "") {
  return error.issues.slice(0, 3).map(issue => {
    const path = (collection + issue.path.map(key =>
      typeof key === "number" ? `[${key}]` : `.${String(key)}`
    ).join("")).replace(/^\./, "");
    const message = issue.code !== "invalid_format" ? issue.message :
      path.endsWith("text") || path.endsWith("quote") ? "Enter nonblank text." :
      "Use 1–64 letters, digits, dots, underscores or hyphens. Start with a letter or digit.";
    return `${path || "Requirements"} — ${message}`;
  }).join("\n");
}

export async function readJson(file: File, field: string): Promise<unknown> {
  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    throw new Error(`${field} — unable to read ${file.name}. Select the file again.`);
  }
  let raw: string;
  try {
    // File.text() replaces invalid bytes, which can turn distinct citations into matches.
    raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error(`${field} — invalid UTF-8 in ${file.name}. Save the original as UTF-8 and try again.`);
  }
  try {
    return JSON.parse(raw);
  } catch (error) {
    const position = error instanceof Error ? error.message.match(/position \d+/)?.[0] : undefined;
    throw new Error(`${field} — invalid JSON in ${file.name}${position ? " at " + position : ""}. Check brackets and commas.`);
  }
}

export async function importPair(trace: File, proposal: File): Promise<Snapshots> {
  const [previous, nextRequirements] = await Promise.all([
    readJson(trace, "Previous trace"), readJson(proposal, "Proposed requirements"),
  ]);
  const result = reviewInput.safeParse({ previous, nextRequirements });
  if (!result.success) throw new Error(validationMessage(result.error));
  return result.data;
}

export type Edit =
  | { kind: "add" | "edit"; id: string; text: string }
  | { kind: "remove" | "restore"; id: string };

export function textareaValue(text: string) {
  return text.replace(/\r\n?/g, "\n");
}

// A textarea exposes LF offsets. Splice each edit into the exact source so untouched
// separators survive, even when several consecutive lines have identical content.
export function editText(source: string, value: string, caret: number): string {
  const before = textareaValue(source);
  if (value === before) return source;
  const inserted = Math.max(0, value.length - before.length);
  const prefixLimit = Math.max(0, caret - inserted);
  let start = 0;
  while (start < prefixLimit && before[start] === value[start]) start++;
  let end = before.length, nextEnd = value.length;
  while (end > start && nextEnd > start && before[end - 1] === value[nextEnd - 1]) {
    end--;
    nextEnd--;
  }

  // Each CRLF occupies one extra position in the stored string.
  let rawStart = start, rawEnd = end;
  for (const match of source.matchAll(/\r\n/g)) {
    if (match.index < rawStart) rawStart++;
    if (match.index < rawEnd) rawEnd++;
    else break;
  }
  const ending = source.match(/\r\n?|\n/)?.[0] ?? "\n";
  return source.slice(0, rawStart) + value.slice(start, nextEnd).replaceAll("\n", ending) + source.slice(rawEnd);
}

export function applyEdit(input: Snapshots, edit: Edit): Snapshots {
  const { previous, nextRequirements } = input;
  const original = previous.requirements.find(r => r.id === edit.id);
  const exists = nextRequirements.some(r => r.id === edit.id);
  if (edit.kind === "add" && (exists || original)) {
    throw new Error(exists ? "Requirement ID already exists." : "This ID was removed. Restore it from the list.");
  }
  if ((edit.kind === "edit" || edit.kind === "remove") && !exists) throw new Error("Select a proposed rule.");
  if (edit.kind === "restore" && !original) throw new Error("No original rule to restore.");

  let updated;
  if (edit.kind === "remove") {
    updated = nextRequirements.filter(r => r.id !== edit.id);
  } else {
    const replacement = "text" in edit ? { id: edit.id, text: edit.text } : original!;
    updated = exists ? nextRequirements.map(r => r.id === edit.id ? replacement : r)
      : [...nextRequirements, replacement];
  }
  const result = requirementList.safeParse(updated);
  if (!result.success) throw new Error(validationMessage(result.error, "nextRequirements"));
  return { previous, nextRequirements: result.data };
}
