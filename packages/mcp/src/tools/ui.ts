import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import type { IsolatedApp } from "../app/isolated-app.ts";
import type {
    ClickArgs,
    ScreenshotArgs,
    TargetArgs,
    WaitForArgs,
} from "../cdp/actions.ts";
import { textResult, wrap } from "./result.ts";

export function registerUiTools(server: McpServer, app: IsolatedApp): void {
    server.registerTool(
        "snapshot",
        {
            title: "Snapshot the isolated app",
            description:
                "Return a compact accessibility tree of the app window. Interactive elements carry refs like e12 for click/fill/type/press. Take a new snapshot after navigation or DOM changes.",
            inputSchema: {
                interactive: z
                    .boolean()
                    .optional()
                    .describe("Only include interactive elements."),
                maxItems: z
                    .number()
                    .int()
                    .positive()
                    .optional()
                    .describe("Maximum lines, default 200."),
                find: z
                    .string()
                    .optional()
                    .describe(
                        "Only show lines containing this text, with context."
                    ),
            },
        },
        wrap(
            async (args: {
                interactive?: boolean;
                maxItems?: number;
                find?: string;
            }) => {
                const driver = await app.ensureDriver();
                const snapshot = await driver.snapshot(args);
                return textResult(
                    `${snapshot.text}\n\nRefs: ${snapshot.refs.length}`
                );
            }
        )
    );

    server.registerTool(
        "click",
        {
            title: "Click an element",
            description:
                "Click an element by snapshot ref, CSS selector, or visible text.",
            inputSchema: {
                ref: z.string().optional(),
                selector: z.string().optional(),
                text: z.string().optional(),
                button: z.enum(["left", "right", "middle"]).optional(),
                clickCount: z.number().int().positive().optional(),
            },
        },
        wrap(async (args: ClickArgs) => (await app.ensureDriver()).click(args))
    );

    server.registerTool(
        "hover",
        {
            title: "Hover an element",
            description:
                "Move the pointer over an element by ref, CSS selector, or visible text.",
            inputSchema: {
                ref: z.string().optional(),
                selector: z.string().optional(),
                text: z.string().optional(),
            },
        },
        wrap(async (args: TargetArgs) => (await app.ensureDriver()).hover(args))
    );

    server.registerTool(
        "fill",
        {
            title: "Fill an input",
            description:
                "Replace the value of an input, textarea, or contenteditable element. Uses native setters and fires input/change so React state updates.",
            inputSchema: {
                ref: z.string().optional(),
                selector: z.string().optional(),
                value: z.string(),
            },
        },
        wrap(async (args: TargetArgs & { value: string }) =>
            (await app.ensureDriver()).fill(args)
        )
    );

    server.registerTool(
        "type",
        {
            title: "Type text",
            description:
                "Focus an element and type text into it. Set submit to press Enter afterwards.",
            inputSchema: {
                ref: z.string().optional(),
                selector: z.string().optional(),
                text: z.string(),
                delay: z.number().int().min(0).optional(),
                submit: z.boolean().optional(),
            },
        },
        wrap(
            async (
                args: TargetArgs & {
                    text: string;
                    delay?: number;
                    submit?: boolean;
                }
            ) => (await app.ensureDriver()).type(args)
        )
    );

    server.registerTool(
        "press",
        {
            title: "Press a key",
            description:
                "Press a key or chord such as Enter, Escape, ArrowDown, Mod+K, or Control+Shift+P. Mod maps to Control on Windows/Linux and Meta on macOS.",
            inputSchema: {
                key: z.string(),
                ref: z.string().optional(),
                selector: z.string().optional(),
                count: z.number().int().positive().optional(),
            },
        },
        wrap(
            async (args: {
                key: string;
                ref?: string;
                selector?: string;
                count?: number;
            }) => (await app.ensureDriver()).press(args)
        )
    );

    server.registerTool(
        "scroll",
        {
            title: "Scroll",
            description:
                "Scroll with the mouse wheel, or jump to the top/bottom of the nearest scrollable container.",
            inputSchema: {
                ref: z.string().optional(),
                selector: z.string().optional(),
                deltaX: z.number().optional(),
                deltaY: z.number().optional(),
                to: z.enum(["top", "bottom"]).optional(),
            },
        },
        wrap(
            async (args: {
                ref?: string;
                selector?: string;
                deltaX?: number;
                deltaY?: number;
                to?: "top" | "bottom";
            }) => (await app.ensureDriver()).scroll(args)
        )
    );

    server.registerTool(
        "screenshot",
        {
            title: "Screenshot the isolated app",
            description:
                "Capture the app window or a single element as a PNG. Returns the image inline unless path is set.",
            inputSchema: {
                ref: z.string().optional(),
                selector: z.string().optional(),
                path: z.string().optional(),
                fullPage: z.boolean().optional(),
            },
        },
        wrap(async (args: ScreenshotArgs) => {
            const result = await (await app.ensureDriver()).screenshot(args);
            if (result.data) {
                return {
                    content: [
                        {
                            type: "image" as const,
                            data: result.data,
                            mimeType: result.mimeType ?? "image/png",
                        },
                    ],
                };
            }
            return textResult(result);
        })
    );

    server.registerTool(
        "eval",
        {
            title: "Evaluate JavaScript",
            description:
                "Evaluate JavaScript in the isolated app's page. Use for inspection; prefer snapshot/click for normal interaction.",
            inputSchema: {
                expression: z.string(),
            },
        },
        wrap(async (args: { expression: string }) =>
            (await app.ensureDriver()).evaluate(args.expression)
        )
    );

    server.registerTool(
        "wait_for",
        {
            title: "Wait for the app",
            description:
                "Wait for visible text, a selector to reach a state, or a fixed delay.",
            inputSchema: {
                text: z.string().optional(),
                selector: z.string().optional(),
                state: z
                    .enum(["visible", "hidden", "attached", "detached"])
                    .optional(),
                ms: z.number().int().min(0).optional(),
                timeout: z.number().int().positive().optional(),
            },
        },
        wrap(async (args: WaitForArgs) =>
            (await app.ensureDriver()).waitFor(args)
        )
    );
}
