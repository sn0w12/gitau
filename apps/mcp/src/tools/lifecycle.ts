import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import type { IsolatedApp } from "../app/isolated-app.ts";
import { wrap } from "./result.ts";

export function registerLifecycleTools(
    server: McpServer,
    app: IsolatedApp
): void {
    server.registerTool(
        "launch",
        {
            title: "Launch isolated gitau",
            description:
                "Start a gitau instance in an isolated data root with fixture repositories. Returns immediately with phase=starting while the window builds; call wait_ready (or status) before interacting. The isolated app's telemetry is captured by a local sink, never uploaded, and it never reads or writes the user's settings, session, caches, repos, or keychain tokens.",
            inputSchema: {
                reset: z
                    .boolean()
                    .optional()
                    .describe(
                        "Delete the isolated root and recreate it before launching."
                    ),
                timeoutMs: z
                    .number()
                    .int()
                    .positive()
                    .optional()
                    .describe(
                        "Maximum time to wait for the app window, default 240000."
                    ),
                reactScan: z
                    .boolean()
                    .optional()
                    .describe(
                        "Enable the React Scan overlay and instrumentation. Requires a fresh launch."
                    ),
            },
        },
        wrap(
            (args: {
                reset?: boolean;
                timeoutMs?: number;
                reactScan?: boolean;
            }) => app.launch(args)
        )
    );

    server.registerTool(
        "wait_ready",
        {
            title: "Wait for the isolated app",
            description:
                "Wait for the isolated app window to become ready. Call this after launch, especially on the first run when Rust is compiling.",
            inputSchema: {
                timeoutMs: z
                    .number()
                    .int()
                    .positive()
                    .optional()
                    .describe("Maximum wait, default 55000."),
            },
        },
        wrap((args: { timeoutMs?: number }) => app.waitForReady(args.timeoutMs))
    );

    server.registerTool(
        "status",
        {
            title: "Isolated app status",
            description:
                "Report whether the isolated gitau instance is running, its ports, fixture repositories, React Scan state, and log paths.",
            inputSchema: {},
        },
        wrap(() => app.status())
    );

    server.registerTool(
        "stop",
        {
            title: "Stop isolated gitau",
            description:
                "Stop the isolated app, its Vite server, and the local telemetry sink. Set removeData to also delete the isolated root and fixtures.",
            inputSchema: {
                removeData: z.boolean().optional(),
            },
        },
        wrap(async (args: { removeData?: boolean }) => {
            await app.stop({ removeData: args.removeData });
            return app.status();
        })
    );

    server.registerTool(
        "logs",
        {
            title: "Isolated app logs",
            description:
                "Read the tail of the isolated app, Tauri harness, and Vite logs.",
            inputSchema: {
                lines: z.number().int().positive().optional(),
            },
        },
        wrap((args: { lines?: number }) => app.logs(args.lines))
    );

    server.registerTool(
        "fixtures",
        {
            title: "Fixture repositories",
            description:
                "List the isolated fixture repositories available to the app.",
            inputSchema: {},
        },
        wrap(() => app.fixtureList())
    );
}
