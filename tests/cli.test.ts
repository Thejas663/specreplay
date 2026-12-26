import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { linkSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import pkg from "../package.json" with { type: "json" };
import { auditInput, auditTrace, requirementList } from "../src/audit.ts";
import { startReview } from "../src/decisions.ts";
import { markdownReport } from "../src/report.ts";
import { reviewChanges } from "../src/review.ts";
import { resumeReview, saveReview } from "../src/reviewFile.ts";

const cli = fileURLToPath(new URL("../scripts/cli.ts", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "specreplay cli "));
after(() => rmSync(dir, { recursive: true, force: true }));

const previous = auditInput.parse(JSON.parse(readFileSync(new URL("../examples/cricket.json", import.meta.url), "utf8")));
const nextRequirements = requirementList.parse(JSON.parse(
  readFileSync(new URL("../examples/tournament-requirements.json", import.meta.url), "utf8")
));
const pair = { previous, nextRequirements };
const audit = ["audit", "--input", "old trace.json"];
const review = ["review", "--previous", "old trace.json", "--next", "new rules.json"];
const put = (file: string, data: unknown) => writeFileSync(join(dir, file), JSON.stringify(data));
put("old trace.json", previous);
put("new rules.json", nextRequirements);

function run(args: string[], code = 0) {
  const result = spawnSync(process.execPath, [cli, ...args], { cwd: dir, encoding: "utf8", timeout: 15000 });
  assert.ifError(result.error);
  assert.equal(result.status, code, result.stderr);
  if (code === 2) {
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /^SpecReplay: .+\n$/);
    assert.doesNotMatch(result.stderr, /private-value|at file:|\n\s+at /);
  } else {
    assert.equal(result.stderr, "");
  }
  return result;
}

test("global and command help describe only supported formats and flags", () => {
  assert.match(run(["--help"]).stdout, /audit --input.*review --previous/s);
  const auditHelp = run(["audit", "--help"]).stdout;
  assert.match(auditHelp, /--format text\|json/);
  assert.doesNotMatch(auditHelp, /--previous|--fail-on-review|markdown/);
  assert.match(run(["review", "--help"]).stdout, /--next.*review-json.*--fail-on-review/s);
});

test("version comes from the package even outside the checkout", () => {
  assert.equal(run(["--version"]).stdout, pkg.version + "\n");
});

test("default audit text includes evidence, gaps and the semantic review boundary", () => {
  const { stdout } = run(audit);
  assert.match(stdout, /Citations\s+5.*T2 -> R2\s+#1\s+exact_quote.*T4 -> R9\s+#1\s+unknown_requirement/s);
  assert.match(stdout, /No exact spec\s+R2, R3.*No exact test\s+R3.*Semantic review\s+required/s);
});

test("default review reports affected pairs separately from historical issues and succeeds", () => {
  const { stdout } = run(review);
  assert.match(stdout, /Changed\s+R2.*Affected pairs\s+1.*source text changed.*Tests\s+T2/s);
  assert.match(stdout, /T2\s+#1\s+exact_quote -> exact_quote/);
  assert.match(stdout, /Existing issues\s+2.*T3 -> R3.*quote_mismatch.*T4 -> R9.*unknown_requirement/s);
  assert.match(stdout, /Semantic review\s+required/);
  assert.doesNotMatch(stdout, /failed/i);
});

test("audit and review JSON match the engines and are byte-stable across runs", () => {
  for (const [args, report] of [[audit, auditTrace(previous)], [review, reviewChanges(pair)]] as const) {
    const command = [...args, "--format", "json"];
    const { stdout } = run(command);
    assert.deepEqual(JSON.parse(stdout), report);
    assert.equal(run(command).stdout, stdout);
  }
});

test("named Markdown includes the full shared report with escaped prose", () => {
  const name = "Tournament <review>";
  const result = run([...review, "--name", name, "--format", "markdown"]);
  assert.equal(result.stdout, markdownReport(startReview(pair, name)));
  assert.match(result.stdout, /Tournament &lt;review&gt;.*Pending.*Existing citation issues.*T4/s);
});

test("review-json resumes as a version 1 review with the affected pair pending", () => {
  const { stdout } = run([...review, "--format", "review-json"]);
  assert.equal(stdout, saveReview(startReview(pair, "old trace.json")));
  const resumed = resumeReview(JSON.parse(stdout));
  assert.deepEqual([...resumed.pairs.keys()], ["R2/T2"]);
  assert.equal(resumed.records.size, 0);
});

test("policy exits 1 after delivering the same complete result in every format", () => {
  for (const format of ["text", "json", "markdown", "review-json"]) {
    const args = [...review, "--format", format];
    assert.equal(run([...args, "--fail-on-review"], 1).stdout, run(args).stdout);
  }
});

test("historical issues, additions and changes without affected pairs do not trip policy", () => {
  const extra = { id: "R4", text: "Uncited rule" };
  put("uncited.json", { ...previous, requirements: [...previous.requirements, extra] });
  put("addition.json", [...previous.requirements, { ...extra, text: "Revised" }, { id: "R5", text: "Added" }]);
  const { stdout } = run(["review", "--previous", "uncited.json", "--next", "addition.json", "--fail-on-review"]);
  assert.match(stdout, /Changed\s+R4.*Added\s+R5.*Affected pairs\s+0.*Existing issues\s+2/s);
  put("same.json", previous.requirements);
  assert.match(run([...review.slice(0, -1), "same.json", "--fail-on-review"]).stdout, /Existing issues\s+2/);
});

test("empty proposal removes original requirements, including linked specifications", () => {
  put("empty.json", []);
  const { stdout } = run([...review.slice(0, -1), "empty.json", "--fail-on-review"], 1);
  assert.match(stdout, /Removed\s+R1, R2, R3.*Affected pairs\s+4.*requirement removed.*Specifications\s+S1/s);
  assert.match(stdout, /exact_quote -> unknown_requirement/);
});

test("Unicode, BOM and mixed line endings survive a review file round trip", () => {
  const text = "予約 🏏\r\nಕನ್ನಡ\nCafé\r\n";
  const rules = [{ id: "R1", text }];
  const trace = { requirements: rules, artifacts: [] };
  writeFileSync(join(dir, "unicode.json"), "\uFEFF" + JSON.stringify(trace));
  const proposed = [{ id: "R1", text: text + "追加" }];
  put("unicode next.json", proposed);
  const { stdout } = run(["review", "--previous", "unicode.json", "--next", "unicode next.json", "--format=review-json"]);
  assert.deepEqual(resumeReview(JSON.parse(stdout)).input, { previous: trace, nextRequirements: proposed });
});

test("missing commands, missing values, unknown options and extra arguments exit 2", () => {
  for (const args of [[], ["diff"], ["audit"], ["review", "--previous", "old trace.json"],
    ["audit", "--input"], [...audit, "--unknown"], [...review, "stray"], [...review, "--name", " "],
    [...audit, "--output="], [...audit, "--force"], ["--version", "--help"]]) run(args, 2);
});

test("duplicate string and boolean options are rejected", () => {
  for (const args of [[...audit, "--input=again"], [...review, "--format=json", "--format", "json"],
    [...review, "--fail-on-review", "--fail-on-review"]]) {
    assert.match(run(args, 2).stderr, /Duplicate option/);
  }
});

test("unsupported format and command combinations exit 2", () => {
  for (const args of [[...audit, "--format", "markdown"], [...audit, "--format", "review-json"],
    [...audit, "--fail-on-review"], [...audit, "--name", "test"], [...review, "--format", "xml"],
    [...review, "--input", "old trace.json"]]) run(args, 2);
});

test("missing input, directory input and invalid output paths are operational errors", () => {
  assert.match(run(["audit", "--input", "absent.json"], 2).stderr, /not found/);
  assert.match(run(["audit", "--input", "."], 2).stderr, /regular file/);
  assert.match(run([...audit, "--output", "absent/report.json"], 2).stderr, /--output/);
  assert.match(run([...audit, "--output", ".", "--force"], 2).stderr, /regular file/);
});

test("malformed UTF-8, JSON and schema errors do not leak file contents", () => {
  const invalid = join(dir, "invalid.json");
  writeFileSync(invalid, Buffer.from([0x22, 0xff, 0x22]));
  assert.match(run([...review.slice(0, -1), invalid], 2).stderr, /--next.*UTF-8/);
  writeFileSync(invalid, '{"private-value":bad}');
  assert.match(run(["audit", "--input", invalid], 2).stderr, /invalid JSON/);
  put("invalid.json", { ...previous, "private-value": true });
  assert.match(run(["audit", "--input", invalid], 2).stderr, /unexpected field/);
  put("invalid.json", [nextRequirements[0], nextRequirements[0]]);
  assert.match(run([...review.slice(0, -1), invalid], 2).stderr, /nextRequirements.*Duplicate requirement/);
});

test("output paths with spaces are exclusive by default and force replaces only on success", () => {
  const file = join(dir, "saved review.json");
  const args = [...review, "--format", "review-json", "--name", "Local review", "--output", file];
  assert.equal(run([...args, "--fail-on-review"], 1).stdout, "");
  assert.equal(readFileSync(file, "utf8"), saveReview(startReview(pair, "Local review")));
  writeFileSync(file, "keep this");
  assert.match(run(args, 2).stderr, /--force/);
  run(["audit", "--input", "absent.json", "--output", file, "--force"], 2);
  assert.equal(readFileSync(file, "utf8"), "keep this");
  assert.equal(run([...args, "--force"]).stdout, "");
  assert.equal(readFileSync(file, "utf8"), saveReview(startReview(pair, "Local review")));
  assert.equal(readdirSync(dir).some(name => name.startsWith(".specreplay-")), false);
});

test("force protects both inputs, aliases, hard links and symbolic links", () => {
  const old = join(dir, "old trace.json");
  const next = join(dir, "new rules.json");
  linkSync(old, join(dir, "hard.json"));
  symlinkSync(next, join(dir, "sym.json"));
  for (const path of [old, "./new rules.json", "hard.json", "sym.json"]) {
    run([...review, "--output", path, "--force", "--fail-on-review"], 2);
  }
  run([...audit, "--output", old, "--force"], 2);
  assert.equal(readFileSync(old, "utf8"), JSON.stringify(previous));
  assert.equal(readFileSync(next, "utf8"), JSON.stringify(nextRequirements));
});
