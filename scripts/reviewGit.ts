import { lstatSync, realpathSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { saveReview } from "../src/reviewFile.ts";
import { CliError, writeOutput } from "./cliFiles.ts";
import { parseOptions, runCli } from "./cliRuntime.ts";
import { reviewGit } from "./gitTrace.ts";
import { impactSummary } from "./impactSummary.ts";

const help = [
  "Usage: npm run --silent review:git -- --base <full-sha> --head <full-sha> --trace <path.json>",
  "  --summary <file>      Write Markdown to a new file instead of stdout",
  "  --review-json <file>  Also save a complete pending review to a new file",
  "  --help                Show this help",
  "Compare the base trace with committed proposed requirements. For a PR use the proposed merge SHA.",
  "Advisory findings exit 0. Invalid inputs and execution failures exit 2.",
  "",
].join("\n");

// Check both destinations before publishing either. writeOutput still enforces
// exclusive creation at the point of publication, including against races.
function destination(path: string | undefined, reserved: Set<string>) {
  if (!path) return;
  if (!path.trim() || /[\p{Cc}]/u.test(path) || path.endsWith(sep) || path.split(sep).includes("..")) {
    throw new CliError("Invalid output path");
  }
  let target: string;
  try {
    target = join(realpathSync.native(dirname(path)), basename(path));
    if (lstatSync(target, { throwIfNoEntry: false })) throw new CliError("Output already exists. Choose a new file");
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw new CliError("Cannot access output directory. Choose an existing writable directory");
  }
  const key = target.toLowerCase();
  if (reserved.has(key) || key.split(sep).includes(".git")) {
    throw new CliError("Choose distinct output paths outside Git metadata and the tracked trace");
  }
  reserved.add(key);
  return target;
}

function main(args: string[]) {
  const { base, head, trace, summary, "review-json": json, help: showHelp } = parseOptions(args, {
    base: { type: "string" },
    head: { type: "string" },
    trace: { type: "string" },
    summary: { type: "string" },
    "review-json": { type: "string" },
    help: { type: "boolean" },
  });
  if (showHelp) {
    process.stdout.write(help);
    return 0;
  }
  if (!base || !head || !trace) throw new CliError("Expected --base, --head and --trace. Use --help for usage");

  const revisions = { base, head, trace };
  const review = reviewGit(revisions);
  const reserved = new Set([resolve(trace).toLowerCase()]);
  const markdownPath = destination(summary, reserved);
  const reviewPath = destination(json, reserved);
  const markdown = impactSummary(review, revisions);
  if (reviewPath) writeOutput(reviewPath, saveReview(review), [], false);
  if (markdownPath) writeOutput(markdownPath, markdown, [], false);
  else process.stdout.write(markdown);
  return 0;
}

runCli(main);
