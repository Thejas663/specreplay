import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../src/server.ts", import.meta.url));
const command = process.execPath;
const args = [script];

console.log("Codex extension • trusted project .codex/config.toml\n");
console.log("[mcp_servers.specreplay]");
console.log("command = " + JSON.stringify(command));
console.log("args = " + JSON.stringify(args));
console.log("\nAntigravity native agent • .agents/mcp_config.json\n");
console.log(JSON.stringify({ mcpServers: { specreplay: { command, args } } }, null, 2));
