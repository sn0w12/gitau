import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { IsolatedApp } from "./app/isolated-app.ts";
import { repoRoot } from "./config.ts";
import { registerLifecycleTools } from "./tools/lifecycle.ts";
import { registerReactScanTools } from "./tools/react-scan.ts";
import { registerTelemetryTools } from "./tools/telemetry.ts";
import { registerUiTools } from "./tools/ui.ts";

const app = new IsolatedApp({ repoRoot });
const server = new McpServer({ name: "gitau", version: "0.2.0" });

registerLifecycleTools(server, app);
registerUiTools(server, app);
registerReactScanTools(server, app);
registerTelemetryTools(server, app);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`gitau MCP ready (root ${app.dataRoot})`);

async function shutdown(): Promise<void> {
    try {
        await app.stop();
    } finally {
        process.exit(0);
    }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
