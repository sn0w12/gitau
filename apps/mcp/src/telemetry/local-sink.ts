import http from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";

import { freePort, sleep } from "../process/run.ts";

interface BatchSpan {
    name?: string;
    startUs?: number;
    durationUs?: number;
    attributes?: Record<string, unknown>;
    error?: unknown;
    children?: BatchSpan[];
}

interface BatchTrace {
    startUnixMs?: number;
    durationUs?: number;
    root?: BatchSpan;
}

interface BatchDocument {
    createdAtUnixMs?: number;
    traces?: BatchTrace[];
    errors?: unknown[];
    [key: string]: unknown;
}

export interface CapturedBatch {
    receivedAt: number;
    bytes: number;
    body: BatchDocument;
}

export interface CapturedSpan {
    batch: number;
    trace: number;
    depth: number;
    name: string;
    startUs: number;
    durationUs: number;
    attributes: Record<string, unknown>;
    error: unknown;
}

export interface SinkStatus {
    endpoint: string;
    batches: number;
    bytes: number;
    lastBatchAt: number | null;
}

const MAX_BATCHES = 100;
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_BODY_BYTES = 4 * 1024 * 1024;

export class LocalTelemetrySink {
    private server: http.Server | null = null;
    private batches: CapturedBatch[] = [];
    private bytes = 0;
    private port = 0;

    async start(): Promise<void> {
        this.port = await freePort();
        this.server = http.createServer((request, response) => {
            void this.handle(request, response);
        });
        await new Promise<void>((resolve, reject) => {
            this.server?.once("error", reject);
            this.server?.listen(this.port, "127.0.0.1", () => resolve());
        });
    }

    get endpoint(): string {
        return `http://127.0.0.1:${this.port}/v1/batches`;
    }

    status(): SinkStatus {
        return {
            endpoint: this.endpoint,
            batches: this.batches.length,
            bytes: this.bytes,
            lastBatchAt: this.batches.at(-1)?.receivedAt ?? null,
        };
    }

    clear(): void {
        this.batches = [];
        this.bytes = 0;
    }

    list(limit = 5): CapturedBatch[] {
        return this.batches
            .slice(-Math.max(1, Math.min(limit, MAX_BATCHES)))
            .reverse();
    }

    spans(limit = 100, name?: string): CapturedSpan[] {
        const spans: CapturedSpan[] = [];
        const needle = name?.toLowerCase();
        for (const [batchIndex, batch] of this.batches.entries()) {
            for (const [traceIndex, trace] of (
                batch.body.traces ?? []
            ).entries()) {
                const visit = (span: BatchSpan, depth: number): void => {
                    if (!needle || span.name?.toLowerCase().includes(needle)) {
                        spans.push({
                            batch: batchIndex,
                            trace: traceIndex,
                            depth,
                            name: span.name ?? "(unnamed)",
                            startUs: span.startUs ?? 0,
                            durationUs: span.durationUs ?? 0,
                            attributes: span.attributes ?? {},
                            error: span.error ?? null,
                        });
                    }
                    for (const child of span.children ?? [])
                        visit(child, depth + 1);
                };
                if (trace.root) visit(trace.root, 0);
            }
        }
        return spans
            .sort((a, b) => b.durationUs - a.durationUs)
            .slice(0, Math.max(1, Math.min(limit, 1000)));
    }

    errors(limit = 50): unknown[] {
        const errors: unknown[] = [];
        for (const batch of this.batches) {
            for (const error of batch.body.errors ?? []) errors.push(error);
            for (const trace of batch.body.traces ?? []) {
                const visit = (span: BatchSpan): void => {
                    if (span.error) errors.push(span.error);
                    for (const child of span.children ?? []) visit(child);
                };
                if (trace.root) visit(trace.root);
            }
        }
        return errors.slice(-Math.max(1, Math.min(limit, 500)));
    }

    async waitForBatch(
        afterCount: number,
        timeoutMs: number
    ): Promise<CapturedBatch | null> {
        const deadline = Date.now() + timeoutMs;
        while (Date.now() < deadline) {
            if (this.batches.length > afterCount) {
                return this.batches.at(-1) ?? null;
            }
            await sleep(200);
        }
        return null;
    }

    async stop(): Promise<void> {
        const server = this.server;
        this.server = null;
        if (!server) return;
        await new Promise<void>((resolve) => {
            server.close(() => resolve());
        });
    }

    private async handle(
        request: IncomingMessage,
        response: ServerResponse
    ): Promise<void> {
        if (request.method !== "POST") {
            response.writeHead(405).end();
            return;
        }

        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of request) {
            const buffer = Buffer.from(chunk as Uint8Array);
            size += buffer.length;
            if (size > MAX_BODY_BYTES) {
                response.writeHead(413).end();
                request.destroy();
                return;
            }
            chunks.push(buffer);
        }

        let body: BatchDocument;
        try {
            body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
            response.writeHead(400).end();
            return;
        }

        this.batches.push({
            receivedAt: Date.now(),
            bytes: size,
            body,
        });
        this.bytes += size;
        while (
            this.batches.length > MAX_BATCHES ||
            (this.bytes > MAX_BYTES && this.batches.length > 1)
        ) {
            const removed = this.batches.shift();
            if (!removed) break;
            this.bytes -= removed.bytes;
        }

        response
            .writeHead(200, { "Content-Type": "application/json" })
            .end("{}");
    }
}
