import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import type { IsolatedApp } from "../app/isolated-app.ts";
import {
    reactScanFocus,
    reactScanReport,
    reactScanReset,
    reactScanSet,
    reactScanStatus,
} from "../react-scan/controller.ts";
import type { ReactScanOptions } from "../react-scan/controller.ts";
import { wrap } from "./result.ts";

export function registerReactScanTools(
    server: McpServer,
    app: IsolatedApp
): void {
    server.registerTool(
        "react_scan_status",
        {
            title: "React Scan status",
            description:
                "Report whether React Scan is available in the isolated instance, its current options, pause state, and toolbar presence. Launch with reactScan: true to enable it.",
            inputSchema: {},
        },
        wrap(async () => reactScanStatus(await app.ensureDriver()))
    );

    server.registerTool(
        "react_scan_focus",
        {
            title: "Focus a component for React Scan",
            description:
                "Focus a DOM element's nearest React component in React Scan. Once focused, React Scan records render counts and times for the app's commits; trigger an interaction and call react_scan_report.",
            inputSchema: {
                selector: z
                    .string()
                    .optional()
                    .describe("CSS selector to focus, default body."),
            },
        },
        wrap(async (args: { selector?: string }) =>
            reactScanFocus(await app.ensureDriver(), args.selector)
        )
    );

    server.registerTool(
        "react_scan_report",
        {
            title: "React Scan render report",
            description:
                "Return components tracked by React Scan, sorted by total render time. Includes render count and time per component after react_scan_focus.",
            inputSchema: {
                limit: z
                    .number()
                    .int()
                    .positive()
                    .optional()
                    .describe("Maximum components, default 40."),
            },
        },
        wrap(async (args: { limit?: number }) =>
            reactScanReport(await app.ensureDriver(), args.limit)
        )
    );

    server.registerTool(
        "react_scan_set",
        {
            title: "Configure React Scan",
            description:
                "Change React Scan options in the running isolated app. Use enabled to pause or resume scanning, showToolbar to hide the overlay, and trackUnnecessaryRenders or log when needed.",
            inputSchema: {
                enabled: z.boolean().optional(),
                showToolbar: z.boolean().optional(),
                trackUnnecessaryRenders: z.boolean().optional(),
                log: z.boolean().optional(),
                showFPS: z.boolean().optional(),
                animationSpeed: z.enum(["slow", "fast", "off"]).optional(),
            },
        },
        wrap(async (args: ReactScanOptions) =>
            reactScanSet(await app.ensureDriver(), args)
        )
    );

    server.registerTool(
        "react_scan_reset",
        {
            title: "Reset React Scan",
            description:
                "Clear the accumulated render report and restart React Scan instrumentation.",
            inputSchema: {},
        },
        wrap(async () => reactScanReset(await app.ensureDriver()))
    );
}
