import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import type { IsolatedApp } from "../app/isolated-app.ts";
import type { UiDriver } from "../cdp/actions.ts";
import { wrap } from "./result.ts";

async function optionalDriver(app: IsolatedApp): Promise<UiDriver | null> {
    if (!app.running) return null;
    try {
        return await app.ensureDriver();
    } catch {
        return null;
    }
}

export function registerTelemetryTools(
    server: McpServer,
    app: IsolatedApp
): void {
    server.registerTool(
        "telemetry_status",
        {
            title: "Local telemetry status",
            description:
                "Report the isolated app's local telemetry state: whether the setting is enabled, the frontend pending span count, and the local sink's captured batch and byte counts. The isolated app's telemetry endpoint always points at this local sink.",
            inputSchema: {},
        },
        wrap(async () => app.telemetry.status(await optionalDriver(app)))
    );

    server.registerTool(
        "telemetry_set",
        {
            title: "Enable or disable local telemetry",
            description:
                "Toggle telemetry consent in the isolated app. This updates the generated settings and starts or stops span recording. Uploads still go only to the local sink.",
            inputSchema: {
                enabled: z.boolean(),
            },
        },
        wrap(async (args: { enabled: boolean }) =>
            app.telemetry.setEnabled(await app.ensureDriver(), args.enabled)
        )
    );

    server.registerTool(
        "telemetry_batches",
        {
            title: "Captured telemetry batches",
            description:
                "Return raw telemetry batches captured by the local sink from this isolated session, newest first.",
            inputSchema: {
                limit: z.number().int().positive().optional(),
            },
        },
        wrap((args: { limit?: number }) => app.telemetry.batches(args.limit))
    );

    server.registerTool(
        "telemetry_spans",
        {
            title: "Captured telemetry spans",
            description:
                "Flatten captured telemetry spans from this isolated session, sorted by duration. Optionally filter by span name.",
            inputSchema: {
                limit: z.number().int().positive().optional(),
                name: z.string().optional(),
            },
        },
        wrap((args: { limit?: number; name?: string }) =>
            app.telemetry.spans(args.limit, args.name)
        )
    );

    server.registerTool(
        "telemetry_errors",
        {
            title: "Captured telemetry errors",
            description:
                "Return error records from spans and batches captured in this isolated session.",
            inputSchema: {
                limit: z.number().int().positive().optional(),
            },
        },
        wrap((args: { limit?: number }) => app.telemetry.errors(args.limit))
    );

    server.registerTool(
        "telemetry_clear",
        {
            title: "Clear captured telemetry",
            description:
                "Drop every batch held by the local telemetry sink without changing the app's consent setting.",
            inputSchema: {},
        },
        wrap(() => app.telemetry.clear())
    );

    server.registerTool(
        "telemetry_flush",
        {
            title: "Flush frontend telemetry",
            description:
                "Flush the isolated app's frontend span buffer to the backend immediately. The backend still batches on its own 15 second timer; use telemetry_wait to wait for the sink to receive it.",
            inputSchema: {},
        },
        wrap(async () => app.telemetry.flushClient(await app.ensureDriver()))
    );

    server.registerTool(
        "telemetry_wait",
        {
            title: "Wait for a telemetry batch",
            description:
                "Wait for the local sink to receive the next telemetry batch. Use after telemetry_flush, since the backend batches on a timer.",
            inputSchema: {
                timeoutMs: z.number().int().positive().optional(),
            },
        },
        wrap(async (args: { timeoutMs?: number }) =>
            app.telemetry.wait(await optionalDriver(app), args.timeoutMs)
        )
    );
}
