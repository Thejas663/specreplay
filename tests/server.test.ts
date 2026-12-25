import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { auditInput, auditOutput, requirementList } from "../src/audit.ts";
import { reviewChanges, reviewOutput } from "../src/review.ts";

const sample = new URL("../examples/cricket.json", import.meta.url);
const tournament = new URL("../examples/tournament-requirements.json", import.meta.url);
const trace = auditInput.parse(JSON.parse(await readFile(sample, "utf8")));
const nextRequirements = requirementList.parse(JSON.parse(await readFile(tournament, "utf8")));

async function connectClient(t: TestContext) {
  const client = new Client({ name: "integration-test", version: "0.1.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("../src/server.ts", import.meta.url))],
  });
  t.after(() => client.close());
  await client.connect(transport);
  return client;
}

test("stdio discovers audit_trace, audits the fixture and rejects duplicate IDs", { timeout: 10000 }, async t => {
  const client = await connectClient(t);
  const { tools } = await client.listTools();
  const tool = tools.find(item => item.name === "audit_trace");
  assert.ok(tool?.outputSchema);
  assert.equal(tool.annotations?.readOnlyHint, true);
  const result = await client.callTool({ name: "audit_trace", arguments: trace });
  assert.ok(!result.isError);
  const report = auditOutput.parse(result.structuredContent);
  assert.deepEqual(result.content, [{ type: "text", text: JSON.stringify(result.structuredContent) }]);
  assert.deepEqual(report.requirementsWithoutTestEvidence, ["R3"]);
  assert.deepEqual(report.requirementsWithoutSpecEvidence, ["R2", "R3"]);
  assert.deepEqual(report.links.map(link => link.status), [
    "exact_quote", "exact_quote", "exact_quote", "quote_mismatch", "unknown_requirement",
  ]);
  const invalid = await client.callTool({
    name: "audit_trace", arguments: { ...trace, requirements: [...trace.requirements, trace.requirements[0]] },
  });
  assert.equal(invalid.isError, true);
  assert.match(JSON.stringify(invalid.content), /Duplicate requirement ID/);
});

test("stdio exposes the read-only review tool and returns the tournament report in both formats", { timeout: 10000 }, async t => {
  const client = await connectClient(t);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name).sort(), ["audit_trace", "review_changes"]);
  const tool = tools.find(item => item.name === "review_changes");
  assert.ok(tool?.inputSchema);
  assert.ok(tool.outputSchema);
  assert.equal(tool.annotations?.readOnlyHint, true);
  assert.equal(tool.annotations?.openWorldHint, false);
  assert.equal(tool.annotations?.idempotentHint, true);

  const input = { previous: trace, nextRequirements };
  const result = await client.callTool({ name: "review_changes", arguments: input });
  assert.ok(!result.isError);
  const report = reviewOutput.parse(result.structuredContent);
  assert.deepEqual(report, reviewChanges(input));
  assert.deepEqual(result.content, [{ type: "text", text: JSON.stringify(result.structuredContent) }]);
  assert.deepEqual(report.changed, ["R2"]);
  assert.deepEqual(report.impacts[0]?.affectedTestIds, ["T2"]);
  assert.equal(report.impacts[0]?.citations[0]?.nextStatus, "exact_quote");
  assert.deepEqual(report.existingIssues.map(issue => [issue.artifactId, issue.status]), [
    ["T3", "quote_mismatch"], ["T4", "unknown_requirement"],
  ]);
});

test("stdio rejects invalid snapshots and then accepts an empty next snapshot", { timeout: 10000 }, async t => {
  const client = await connectClient(t);
  const duplicates = [...trace.requirements, ...trace.requirements];
  for (const [args, message] of [
    [{ previous: { ...trace, requirements: duplicates }, nextRequirements }, /Duplicate requirement ID/],
    [{ previous: { ...trace, artifacts: [...trace.artifacts, ...trace.artifacts] }, nextRequirements }, /Duplicate artifact ID/],
    [{ previous: trace, nextRequirements: duplicates }, /Duplicate requirement ID/],
    [{ previous: trace, nextRequirements: [{ id: "R1", text: " " }] }, /nextRequirements/],
    [{ previous: trace, nextRequirements, path: "example" }, /path/],
  ] as const) {
    const invalid = await client.callTool({ name: "review_changes", arguments: args });
    assert.equal(invalid.isError, true);
    assert.match(JSON.stringify(invalid.content), message);
  }

  const result = await client.callTool({ name: "review_changes", arguments: { previous: trace, nextRequirements: [] } });
  assert.ok(!result.isError);
  const report = reviewOutput.parse(result.structuredContent);
  assert.deepEqual(report.removed, ["R1", "R2", "R3"]);
  assert.deepEqual(report.impacts[0]?.affectedSpecIds, ["S1"]);
  assert.deepEqual(report.impacts[0]?.affectedTestIds, ["T1"]);
  assert.ok(report.impacts.every(item => item.newText === null));
});
