import type { UiDriver } from "../cdp/actions.ts";
import { sleep } from "../process/run.ts";
import { LocalTelemetrySink } from "./local-sink.ts";
import type { CapturedBatch, CapturedSpan, SinkStatus } from "./local-sink.ts";

export interface TelemetryStatus {
    sink: SinkStatus;
    frontend: {
        available: boolean;
        enabled: boolean;
        pending: number;
    } | null;
}

export class SessionTelemetry {
    private readonly sink = new LocalTelemetrySink();

    start(): Promise<void> {
        return this.sink.start();
    }

    stop(): Promise<void> {
        return this.sink.stop();
    }

    get endpoint(): string {
        return this.sink.endpoint;
    }

    async status(driver: UiDriver | null): Promise<TelemetryStatus> {
        let frontend: TelemetryStatus["frontend"] = null;
        if (driver) {
            try {
                frontend = await driver.evaluate(`(() => {
                    const api = window.__GITAU_TELEMETRY__;
                    if (!api) {
                        return {
                            available: false,
                            enabled: false,
                            pending: 0,
                        };
                    }
                    return {
                        available: true,
                        enabled: api.enabled(),
                        pending: api.pending().length,
                    };
                })()`);
            } catch {
                frontend = null;
            }
        }
        return { sink: this.sink.status(), frontend };
    }

    async setEnabled(
        driver: UiDriver,
        enabled: boolean
    ): Promise<TelemetryStatus & { enabled: boolean }> {
        const value = await driver.evaluate<boolean>(`(() => {
            const api = window.__GITAU_SETTINGS__;
            if (!api) {
                throw new Error(
                    "The isolated app settings hook is not available."
                );
            }
            api.set("telemetryEnabled", ${JSON.stringify(enabled)});
            return api.get("telemetryEnabled");
        })()`);
        await sleep(150);
        return { enabled: value, ...(await this.status(driver)) };
    }

    batches(limit = 5): CapturedBatch[] {
        return this.sink.list(limit);
    }

    spans(limit = 100, name?: string): CapturedSpan[] {
        return this.sink.spans(limit, name);
    }

    errors(limit = 50): unknown[] {
        return this.sink.errors(limit);
    }

    clear(): SinkStatus {
        this.sink.clear();
        return this.sink.status();
    }

    async flushClient(driver: UiDriver): Promise<unknown> {
        return driver.evaluate(`(() => {
            const api = window.__GITAU_TELEMETRY__;
            if (!api) {
                return { available: false, pending: 0 };
            }
            api.flush();
            return { available: true, pending: api.pending().length };
        })()`);
    }

    async wait(driver: UiDriver | null, timeoutMs = 20000): Promise<unknown> {
        const before = this.sink.status().batches;
        const batch = await this.sink.waitForBatch(before, timeoutMs);
        return {
            received: Boolean(batch),
            batch: batch
                ? {
                      receivedAt: batch.receivedAt,
                      bytes: batch.bytes,
                      traces: batch.body.traces?.length ?? 0,
                      errors: batch.body.errors?.length ?? 0,
                  }
                : null,
            ...(await this.status(driver)),
        };
    }
}
