import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { auditInput, auditOutput, requirementList } from "../src/audit.ts";
import { reviewOutput } from "../src/review.ts";

const sample = new URL("../examples/cricket.json", import.meta.url);
const trace = auditInput.parse(JSON.parse(await readFile(sample, "utf8")));
const tournament = new URL("../examples/tournament-requirements.json", import.meta.url);
const nextRequirements = requirementList.parse(JSON.parse(await readFile(tournament, "utf8")));
const client = new Client({ name: "specreplay-demo", version: "0.1.0" });
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [fileURLToPath(new URL("../src/server.ts", import.meta.url))],
});

async function showAudit(title: string, snapshot: typeof trace) {
  const result = await client.callTool({ name: "audit_trace", arguments: snapshot });
  if (result.isError) throw new Error(JSON.stringify(result.content));
  const report = auditOutput.parse(result.structuredContent);
  console.log("\n" + title);
  for (const link of report.links) {
    console.log(`  ${link.artifactId} → ${link.requirementId}   ${link.status}`);
  }
  console.log("  Missing test evidence:", report.requirementsWithoutTestEvidence.join(", ") || "none");
  console.log("  Missing spec evidence:", report.requirementsWithoutSpecEvidence.join(", ") || "none");
}

async function showTournamentReview() {
  const result = await client.callTool({
    name: "review_changes",
    arguments: { previous: trace, nextRequirements },
  });
  if (result.isError) throw new Error(JSON.stringify(result.content));
  const report = reviewOutput.parse(result.structuredContent);
  console.log("\nC • Tournament exception added to the original policy");
  console.log("  Changed requirements:", report.changed.join(", ") || "none");
  for (const { requirementId, citations } of report.impacts) {
    for (const { artifactId, previousStatus, nextStatus } of citations) {
      console.log(`  Review ${artifactId} → ${requirementId}   ${previousStatus} → ${nextStatus}`);
    }
  }
  for (const link of report.existingIssues) {
    console.log(`  Existing issue ${link.artifactId} → ${link.requirementId}   ${link.status}`);
  }
}

try {
  await client.connect(transport);
  const { tools } = await client.listTools();
  console.log("Discovered MCP tools:", tools.map(tool => tool.name).join(", "));
  await showAudit("A • Original cricket-net policy", trace);
  const replay = structuredClone(trace);
  const policy = replay.requirements.find(req => req.id === "R2");
  if (!policy) throw new Error("Expected cancellation requirement R2 in the example.");
  policy.text = "Allow cancellation at least 12 hours before practice.";
  await showAudit("B • Same tests, R2 changed from 24 to 12 hours in memory", replay);
  console.log("\nReview T2 manually. Does either policy promise a refund?");
  await showTournamentReview();
} finally {
  await client.close();
}
