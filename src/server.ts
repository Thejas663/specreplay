import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { auditInput, auditOutput, auditTrace } from "./audit.ts";
import { reviewChanges, reviewInput, reviewOutput } from "./review.ts";

const server = new McpServer({ name: "specreplay", version: "0.1.0" });
const annotations = { readOnlyHint: true, openWorldHint: false, idempotentHint: true };

function toolResult(report: Record<string, unknown>) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(report) }],
    structuredContent: report,
  };
}

server.registerTool(
  "audit_trace",
  {
    title: "Check requirement IDs and quotes",
    description: "Audit a snapshot of requirements, specifications and tests. Checks case-sensitive quotes against their cited requirement and lists evidence gaps by kind. A matching quote still needs human review for meaning. Evidence indexes start at zero.",
    inputSchema: auditInput,
    outputSchema: auditOutput,
    annotations,
  },
  async (trace) => toolResult(auditTrace(trace)),
);

server.registerTool(
  "review_changes",
  {
    title: "Review requirement changes",
    description: "Compare a previous trace with the next requirements by ID and full text. Lists specifications and tests to review even when quotes survive, and reports old citation problems separately. An empty next snapshot removes all requirements. A review flag does not imply a failed test.",
    inputSchema: reviewInput,
    outputSchema: reviewOutput,
    annotations,
  },
  async (input) => toolResult(reviewChanges(input)),
);

// stdout belongs to the MCP transport. Send diagnostics to stderr.
await server.connect(new StdioServerTransport());
