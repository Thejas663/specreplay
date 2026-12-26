import { execFileSync } from "node:child_process";
import { auditInput } from "../src/audit.ts";
import { startReview } from "../src/decisions.ts";
import { CliError, decodeJson } from "./cliFiles.ts";

export interface Revisions {
  base: string;
  head: string;
  trace: string;
}

// Bound raw input before decoding. Git blobs may include arbitrary whitespace.
const maxBytes = 64 * 1024 * 1024;

function git(cwd: string, args: string[], failure: string) {
  try {
    return execFileSync("git", ["--no-replace-objects", "--literal-pathspecs", ...args], {
      cwd, stdio: ["ignore", "pipe", "pipe"], maxBuffer: maxBytes,
      env: { ...process.env, GIT_NO_LAZY_FETCH: "1", GIT_TERMINAL_PROMPT: "0" },
    });
  } catch {
    throw new CliError(failure);
  }
}

function snapshot(cwd: string, sha: string, path: string, side: "base" | "proposed") {
  const kind = git(cwd, ["cat-file", "-t", sha], "Unavailable " + side + " commit. Fetch the exact Git revision first");
  if (kind.toString().trim() !== "commit") throw new CliError("Expected a " + side + " commit object");

  // Inspect the tree entry first. Reading revision:path alone would also accept symlinks.
  const entry = git(cwd, ["ls-tree", "--full-tree", "-zl", sha, "--", path],
    "Cannot read the " + side + " Git tree").toString();
  if (!entry) {
    throw new CliError(side === "base"
      ? "No baseline trace at this path. A new or renamed trace needs an existing baseline"
      : "Proposed trace missing, deleted or renamed. Restore the tracked path to compare requirements");
  }
  const file = /^100(?:644|755) blob ([0-9a-f]+) +(\d+)\t([^\0]+)\0$/.exec(entry);
  if (!file || file[3] !== path) throw new CliError("Expected a regular file for the " + side + " trace");
  if (Number(file[2]) > maxBytes) throw new CliError("The " + side + " trace exceeds 64 MiB");
  const bytes = git(cwd, ["cat-file", "blob", file[1]!], "Cannot read the " + side + " trace blob");
  const parsed = auditInput.safeParse(decodeJson(bytes, side + " trace"));
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    const message = issue.code === "unrecognized_keys" ? "unexpected field" : issue.message;
    throw new CliError("Invalid " + side + " trace at " + (issue.path.join(".") || "root") + ": " + message);
  }
  return parsed.data;
}

export function reviewGit({ base, head, trace }: Revisions, cwd = process.cwd()) {
  if (trace.length > 240 || !trace.endsWith(".json") ||
      trace.split("/").some(part => !/^[A-Za-z0-9_][A-Za-z0-9._ -]*$/.test(part) || /[. ]$/.test(part))) {
    throw new CliError("--trace must be a safe repository-relative JSON path");
  }
  const format = git(cwd, ["rev-parse", "--show-object-format"], "Run inside a Git repository").toString().trim();
  const length = format === "sha256" ? 64 : 40;
  for (const [flag, value] of [["--base", base], ["--head", head]] as const) {
    if (value.length !== length || !/^[0-9a-f]+$/i.test(value)) {
      throw new CliError(flag + " requires a full " + length + "-digit hexadecimal commit SHA");
    }
  }

  const previous = snapshot(cwd, base, trace, "base");
  const proposed = snapshot(cwd, head, trace, "proposed");
  // A proposal cannot remove its own review obligations by editing artifact links.
  return startReview({ previous, nextRequirements: proposed.requirements }, trace);
}
