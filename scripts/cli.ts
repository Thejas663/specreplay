import { basename } from "node:path";
import { parseOptions, runCli } from "./cliRuntime.ts";
import pkg from "../package.json" with { type: "json" };
import { auditInput, auditTrace } from "../src/audit.ts";
import { startReview } from "../src/decisions.ts";
import { markdownReport } from "../src/report.ts";
import { reviewInput } from "../src/review.ts";
import { reviewName, saveReview } from "../src/reviewFile.ts";
import { CliError, readJson, writeOutput } from "./cliFiles.ts";
import { auditText, reviewText } from "./cliText.ts";

const usage = {
  audit: "audit --input <trace.json> [--format text|json]",
  review: "review --previous <trace.json> --next <requirements.json> [--format text|json|markdown|review-json]",
};

function help(command?: keyof typeof usage) {
  const commands = command ? [command] : (["audit", "review"] as const);
  return [
    "Usage: npm run --silent cli -- <command> [options]",
    ...commands.map(key => "  " + usage[key]),
    "",
    "  --output <file>    Write to a new file instead of stdout",
    "  --force            Replace an existing output file, never an input",
    ...(command === "audit" ? [] : [
      "  --name <name>      Review name (default: previous filename)",
      "  --fail-on-review   Exit 1 after reporting affected pairs",
    ]),
    "  --help             Show global or command help",
    ...(command ? [] : ["  --version          Print the package version"]),
    "",
    "Default format: text. Exit codes: 0 success, 1 review requested by policy, 2 error.",
    "Only explicit citations are checked. Semantic review is required.",
    "",
  ].join("\n");
}

function optionsFor(command: keyof typeof usage, args: string[]) {
  const options = {
    help: { type: "boolean" },
    format: { type: "string" },
    output: { type: "string" },
    force: { type: "boolean" },
    input: { type: "string" },
    previous: { type: "string" },
    next: { type: "string" },
    name: { type: "string" },
    "fail-on-review": { type: "boolean" },
  } as const;
  const values = parseOptions(args, options);
  for (const name of Object.keys(values)) {
    const wrongCommand = command === "audit"
      ? ["previous", "next", "name", "fail-on-review"].includes(name)
      : name === "input";
    if (wrongCommand) throw new CliError("--" + name + " is not available for " + command);
  }
  if (values.force && !values.output) throw new CliError("--force requires --output");
  return values;
}

function json(value: unknown) {
  return JSON.stringify(value, null, 2) + "\n";
}

function main([command, ...args]: string[]) {
  if (command === "--help" || command === "--version") {
    if (args.length) throw new CliError("Use " + command + " on its own");
    process.stdout.write(command === "--help" ? help() : pkg.version + "\n");
    return 0;
  }
  if (command !== "audit" && command !== "review") throw new CliError("Expected audit or review. Use --help for usage");
  const options = optionsFor(command, args);
  if (options.help) {
    process.stdout.write(help(command));
    return 0;
  }

  const format = options.format ?? "text";
  const inputs = [];
  let body: string;
  let status = 0;
  if (command === "audit") {
    if (!options.input) throw new CliError("audit requires --input");
    if (format !== "text" && format !== "json") throw new CliError("audit supports --format text or json");
    const trace = readJson(options.input, "--input");
    inputs.push(trace.stats);
    const report = auditTrace(auditInput.parse(trace.value));
    body = format === "json" ? json(report) : auditText(report);
  } else {
    if (!options.previous || !options.next) throw new CliError("review requires --previous and --next");
    if (!["text", "json", "markdown", "review-json"].includes(format)) throw new CliError("Unsupported review --format");
    const name = reviewName.safeParse(options.name ?? basename(options.previous));
    if (!name.success) throw new CliError("--name must be nonblank and at most 512 characters");
    const previous = readJson(options.previous, "--previous");
    const next = readJson(options.next, "--next");
    inputs.push(previous.stats, next.stats);
    const review = startReview(reviewInput.parse({ previous: previous.value, nextRequirements: next.value }), name.data);
    switch (format) {
      case "json": body = json(review.comparison.report); break;
      case "markdown": body = markdownReport(review); break;
      case "review-json": body = saveReview(review); break;
      default: body = reviewText(review);
    }
    if (options["fail-on-review"] && review.pairs.size) status = 1;
  }
  if (options.output) writeOutput(options.output, body, inputs, options.force ?? false);
  else process.stdout.write(body);
  return status;
}

runCli(main);
