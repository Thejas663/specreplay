import { parseArgs, type ParseArgsOptionsConfig } from "node:util";
import { ZodError } from "zod/v4";
import { CliError } from "./cliFiles.ts";

export function parseOptions<const T extends ParseArgsOptionsConfig>(args: string[], options: T) {
  const { values, tokens } = parseArgs({ args, options, tokens: true });
  const seen = new Set<string>();
  for (const token of tokens) {
    if (token.kind !== "option") throw new CliError("Expected named options only");
    if (seen.has(token.name)) throw new CliError("Duplicate option --" + token.name);
    seen.add(token.name);
    if (token.value === "") throw new CliError("Missing value for --" + token.name);
  }
  if (seen.has("help") && seen.size !== 1) throw new CliError("Use --help on its own");
  return values;
}

function diagnostic(error: unknown) {
  if (error instanceof CliError) return error.message;
  if (error instanceof ZodError) {
    const issue = error.issues[0]!;
    const message = issue.code === "unrecognized_keys" ? "unexpected field" : issue.message;
    return "Invalid " + (issue.path.join(".") || "input") + ": " + message;
  }
  if (error instanceof TypeError && "code" in error && String(error.code).startsWith("ERR_PARSE_ARGS")) {
    return "Unknown option or invalid argument. Check option names and values with --help";
  }
  return "Unable to complete the request";
}

export function runCli(main: (args: string[]) => number) {
  process.stdout.on("error", () => {
    process.stderr.write("SpecReplay: unable to write stdout\n");
    process.exitCode = 2;
  });
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write("SpecReplay: " + diagnostic(error) + "\n");
    process.exitCode = 2;
  }
}
