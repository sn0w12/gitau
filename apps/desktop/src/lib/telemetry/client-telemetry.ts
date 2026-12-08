import type { FrontendAttribute, FrontendSpan } from "@/lib/backend/protocol";
import { settingsStore } from "@/stores/settings-store";

const FLUSH_INTERVAL_MS = 10_000;
const MAX_PENDING_SPANS = 256;

interface PendingSpan {
    name: string;
    startedAt: number;
    durationUs: number;
    attributes: FrontendAttribute[];
}

type Sender = (spans: FrontendSpan[]) => Promise<unknown>;

let enabled = false;
let sender: Sender | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let flushInFlight = false;
let tabSwitchStartedAt: number | null = null;
const pending: PendingSpan[] = [];

export function startClientTelemetry(send: Sender): void {
    sender = send;
    settingsStore.subscribe(syncConsent);
    syncConsent();

    if (typeof window === "undefined") return;
    window.addEventListener("pagehide", flushClientTelemetry, { once: true });
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") flushClientTelemetry();
    });
}

export function isClientTelemetryEnabled(): boolean {
    return enabled;
}

export function recordClientSpan(
    name: string,
    startedAt: number,
    durationMs: number,
    attributes: FrontendAttribute[] = []
): void {
    if (!enabled || !Number.isFinite(durationMs) || durationMs < 0) return;
    if (pending.length >= MAX_PENDING_SPANS) pending.shift();
    pending.push({
        name,
        startedAt,
        durationUs: Math.max(1, Math.round(durationMs * 1000)),
        attributes,
    });
}

export function beginTabSwitch(): void {
    if (enabled) tabSwitchStartedAt = performance.now();
}

export function finishTabSwitch(tabCount: number): void {
    if (!enabled || tabSwitchStartedAt === null) return;
    const startedAt = tabSwitchStartedAt;
    tabSwitchStartedAt = null;
    recordClientSpan(
        "ui.tab.switch",
        startedAt,
        performance.now() - startedAt,
        [{ key: "tabs", value: tabCount }]
    );
}

export function flushClientTelemetry(): void {
    if (!enabled || flushInFlight || sender === null || pending.length === 0) {
        return;
    }

    const batch = pending.splice(0, pending.length);
    const now = performance.now();
    const spans = batch.map((span): FrontendSpan => ({
        name: span.name,
        startedUsAgo: Math.max(0, Math.round((now - span.startedAt) * 1000)),
        durationUs: span.durationUs,
        attributes: span.attributes,
    }));

    flushInFlight = true;
    void sender(spans)
        .catch(() => undefined)
        .finally(() => {
            flushInFlight = false;
        });
}

function syncConsent(): void {
    const next =
        settingsStore.state.ready &&
        settingsStore.state.values.telemetryEnabled === true;
    if (next === enabled) return;

    enabled = next;
    if (enabled) {
        timer ??= setInterval(flushClientTelemetry, FLUSH_INTERVAL_MS);
        return;
    }

    if (timer !== null) {
        clearInterval(timer);
        timer = null;
    }
    pending.length = 0;
    tabSwitchStartedAt = null;
}

if (import.meta.env.DEV) {
    (
        globalThis as unknown as {
            __GITAU_TELEMETRY__: {
                enabled: () => boolean;
                pending: () => PendingSpan[];
                flush: () => void;
            };
        }
    ).__GITAU_TELEMETRY__ = {
        enabled: () => enabled,
        pending: () => pending.map((span) => ({ ...span })),
        flush: flushClientTelemetry,
    };
}
