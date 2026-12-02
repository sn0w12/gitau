import { invoke } from "@tauri-apps/api/core";

import { recordCommandLatency } from "@/lib/telemetry/client-telemetry";

import type { SerializedError } from "../protocol";

export interface InvokeOptions {
    args?: Record<string, unknown>;
}

const TELEMETRY_COMMAND = "telemetry_record_frontend";

export async function invokeCommand<T>(
    command: string,
    options: InvokeOptions = {}
): Promise<T> {
    const startedAt = performance.now();
    try {
        const value = await invoke<T>(command, options.args);
        recordRoundTrip(command, startedAt);
        return value;
    } catch (error) {
        const normalized = normalizeError(error);
        recordRoundTrip(command, startedAt, normalized.code);
        throw normalized;
    }
}

function recordRoundTrip(
    command: string,
    startedAt: number,
    errorCode?: string
): void {
    if (command === TELEMETRY_COMMAND) return;
    recordCommandLatency(command, startedAt, errorCode);
}

export function normalizeError(error: unknown): GitBackendError {
    if (error instanceof GitBackendError) return error;
    if (isSerializedErrorShape(error)) return new GitBackendError(error);
    return new GitBackendError({
        code: "internal",
        message: error instanceof Error ? error.message : String(error),
        retryable: false,
    });
}

function isSerializedErrorShape(value: unknown): value is SerializedError {
    return (
        typeof value === "object" &&
        value !== null &&
        typeof (value as SerializedError).code === "string" &&
        typeof (value as SerializedError).message === "string"
    );
}

export class GitBackendError extends Error implements SerializedError {
    readonly code: string;
    readonly retryable: boolean;
    readonly detail?: string;

    constructor(serialized: SerializedError) {
        super(serialized.message);
        this.name = "GitBackendError";
        this.code = serialized.code;
        this.retryable = serialized.retryable;
        this.detail = serialized.detail;
    }

    get isStaleSnapshot(): boolean {
        return this.code === "staleSnapshot";
    }

    get isCancelled(): boolean {
        return this.code === "cancelled";
    }

    get isConflict(): boolean {
        return this.code === "conflict";
    }

    get isHookFailure(): boolean {
        return this.code === "hookFailed";
    }
}
