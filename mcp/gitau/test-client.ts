import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(here, "src", "index.ts")],
    stderr: "inherit",
});
const client = new Client({ name: "gitau-mcp-test", version: "1.0.0" });
await client.connect(transport);

const tools = await client.listTools();
console.log("tools:", tools.tools.map((tool) => tool.name).join(", "));

const call = async (
    name: string,
    args: Record<string, unknown> = {}
): Promise<Record<string, unknown>> => {
    const result = (await client.callTool(
        { name, arguments: args },
        undefined,
        { timeout: 120000 }
    )) as {
        content?: Array<{ type: string; text?: string }>;
        isError?: boolean;
    };
    const text = result.content
        ?.filter((item) => item.type === "text")
        .map((item) => item.text ?? "")
        .join("\n");
    const images = result.content?.filter((item) => item.type === "image");
    if (images?.length) {
        console.log(`\n== ${name} ==\nimage (${images.length})`);
    } else {
        console.log(`\n== ${name} ==\n${text}`);
    }
    if (result.isError) process.exitCode = 1;
    return result as unknown as Record<string, unknown>;
};

await call("launch", { reset: true, reactScan: true });
await call("wait_ready", { timeoutMs: 55000 });
await call("status");
await call("snapshot", { interactive: true, maxItems: 60 });
await call("fill", { ref: "e41", value: "gitau MCP test commit" });
await call("type", { ref: "e41", text: " typed" });
await call("press", { key: "Mod+K" });
await call("wait_for", { selector: "[role=dialog]", timeout: 5000 });
await call("press", { key: "Escape" });
await call("click", { text: "History" });
await call("wait_for", { text: "History", timeout: 5000 });

await call("react_scan_status");
await call("react_scan_focus", {
    selector: "[data-slot='tabs-strip']",
});
await call("click", { text: "Changes" });
await call("click", { text: "History" });
await call("wait_for", { text: "History", timeout: 5000 });
await call("react_scan_report", { limit: 10 });
await call("react_scan_set", { enabled: false });
await call("react_scan_status");
await call("react_scan_set", { enabled: true });
await call("react_scan_reset");

await call("telemetry_status");
await call("telemetry_wait", { timeoutMs: 25000 });
await call("telemetry_status");
await call("telemetry_spans", { limit: 10 });
await call("telemetry_errors", { limit: 10 });
await call("telemetry_batches", { limit: 1 });
await call("telemetry_set", { enabled: false });
await call("telemetry_set", { enabled: true });
await call("telemetry_clear");
await call("telemetry_flush");

await call("press", { key: "Mod+," });
await call("wait_for", {
    selector: '[data-slot="settings-page"]',
    timeout: 10000,
});
await call("snapshot", { find: "Interface font", maxItems: 40 });
await call("screenshot", {
    path: path.join(os.tmpdir(), "gitau-mcp-test-shot.png"),
});
await call("stop", { removeData: true });

await client.close();
