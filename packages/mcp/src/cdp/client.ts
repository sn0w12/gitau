import { sleep } from "../process/run.ts";

export interface DebugTarget {
    id: string;
    type: string;
    title: string;
    url: string;
    webSocketDebuggerUrl: string;
}

interface Pending {
    method: string;
    resolve: (value: unknown) => void;
    reject: (error: Error) => void;
}

interface CdpMessage {
    id?: number;
    method?: string;
    params?: unknown;
    result?: unknown;
    error?: { message?: string };
}

type Listener = (params: unknown) => void;

function formatException(details: unknown): string {
    const value = details as {
        exception?: { description?: string; value?: unknown };
        text?: string;
    };
    return (
        value.exception?.description ??
        (value.exception?.value !== undefined
            ? String(value.exception.value)
            : value.text) ??
        "JavaScript evaluation failed"
    );
}

export async function waitForDebugger(
    port: number,
    timeoutMs: number,
    predicate: (target: DebugTarget) => boolean
): Promise<DebugTarget> {
    const deadline = Date.now() + timeoutMs;
    let lastError = "";
    while (Date.now() < deadline) {
        try {
            const response = await fetch(`http://127.0.0.1:${port}/json`, {
                signal: AbortSignal.timeout(2000),
            });
            if (response.ok) {
                const targets = (await response.json()) as DebugTarget[];
                const page = targets.find(
                    (target) =>
                        target.type === "page" &&
                        Boolean(target.webSocketDebuggerUrl) &&
                        !target.url.startsWith("devtools://") &&
                        predicate(target)
                );
                if (page) return page;
            }
        } catch (error) {
            lastError = String((error as Error).message ?? error);
        }
        await sleep(250);
    }
    throw new Error(
        `WebView2 did not expose a debuggable page on port ${port} within ${Math.round(
            timeoutMs / 1000
        )}s${lastError ? `: ${lastError}` : ""}`
    );
}

export class Cdp {
    private readonly socket: WebSocket;
    private readonly pending = new Map<number, Pending>();
    private readonly listeners = new Map<string, Listener[]>();
    private nextId = 0;
    closed = false;

    static async connect(webSocketUrl: string): Promise<Cdp> {
        const socket = new WebSocket(webSocketUrl);
        await new Promise<void>((resolve, reject) => {
            const onOpen = (): void => {
                cleanup();
                resolve();
            };
            const onError = (): void => {
                cleanup();
                reject(new Error(`Could not open CDP socket ${webSocketUrl}`));
            };
            const cleanup = (): void => {
                socket.removeEventListener("open", onOpen);
                socket.removeEventListener("error", onError);
            };
            socket.addEventListener("open", onOpen, { once: true });
            socket.addEventListener("error", onError, { once: true });
        });
        return new Cdp(socket);
    }

    private constructor(socket: WebSocket) {
        this.socket = socket;
        socket.addEventListener("message", (event: MessageEvent) => {
            const message = JSON.parse(String(event.data)) as CdpMessage;

            if (message.id !== undefined && this.pending.has(message.id)) {
                const pending = this.pending.get(message.id);
                this.pending.delete(message.id);
                if (!pending) return;
                if (message.error) {
                    pending.reject(
                        new Error(
                            `${pending.method}: ${
                                message.error.message ??
                                JSON.stringify(message.error)
                            }`
                        )
                    );
                } else {
                    pending.resolve(message.result);
                }
                return;
            }

            if (message.method) {
                for (const listener of this.listeners.get(message.method) ??
                    []) {
                    try {
                        listener(message.params);
                    } catch {
                        // A listener must not break protocol handling.
                    }
                }
            }
        });

        socket.addEventListener("close", () => {
            this.closed = true;
            for (const pending of this.pending.values()) {
                pending.reject(new Error("CDP connection closed"));
            }
            this.pending.clear();
        });
    }

    on(method: string, listener: Listener): void {
        const listeners = this.listeners.get(method) ?? [];
        listeners.push(listener);
        this.listeners.set(method, listeners);
    }

    send<T = unknown>(
        method: string,
        params: Record<string, unknown> = {}
    ): Promise<T> {
        if (this.closed) {
            return Promise.reject(new Error("CDP connection closed"));
        }
        const id = ++this.nextId;
        return new Promise<T>((resolve, reject) => {
            this.pending.set(id, {
                method,
                resolve: (value) => resolve(value as T),
                reject,
            });
            this.socket.send(JSON.stringify({ id, method, params }));
        });
    }

    async evaluate<T = unknown>(
        expression: string,
        options: {
            awaitPromise?: boolean;
            returnByValue?: boolean;
            userGesture?: boolean;
        } = {}
    ): Promise<T> {
        const result = await this.send<{
            result: { value?: unknown };
            exceptionDetails?: unknown;
        }>("Runtime.evaluate", {
            expression,
            awaitPromise: options.awaitPromise ?? true,
            returnByValue: options.returnByValue ?? true,
            userGesture: options.userGesture ?? true,
        });
        if (result.exceptionDetails) {
            throw new Error(formatException(result.exceptionDetails));
        }
        return result.result.value as T;
    }

    close(): void {
        try {
            this.socket.close();
        } catch {
            // Already closed.
        }
    }
}
