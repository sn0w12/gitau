export type ToolContent =
    | { type: "text"; text: string }
    | { type: "image"; data: string; mimeType: string };

export interface ToolResponse {
    [key: string]: unknown;
    content: ToolContent[];
    isError?: boolean;
}

export function textResult(value: unknown): ToolResponse {
    const text =
        typeof value === "string" ? value : JSON.stringify(value, null, 2);
    return { content: [{ type: "text", text }] };
}

export function wrap<TArgs>(
    handler: (args: TArgs) => Promise<unknown> | unknown
): (args: TArgs) => Promise<ToolResponse> {
    return async (args: TArgs) => {
        try {
            const result = await handler(args);
            if (
                result &&
                typeof result === "object" &&
                "content" in result &&
                Array.isArray((result as ToolResponse).content)
            ) {
                return result as ToolResponse;
            }
            return textResult(result);
        } catch (error) {
            return {
                isError: true,
                content: [
                    {
                        type: "text",
                        text:
                            error instanceof Error
                                ? (error.stack ?? error.message)
                                : String(error),
                    },
                ],
            };
        }
    };
}
