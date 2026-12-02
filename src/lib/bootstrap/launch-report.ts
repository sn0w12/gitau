import { getAppRuntime } from "@/lib/bootstrap/app-runtime";

const startedAt = performance.now();
let bootstrapMs = 0;
let settingsMs = 0;
let sessionMs = 0;

export function markBootstrapComplete(phases: {
    settingsMs: number;
    sessionMs: number;
}): void {
    bootstrapMs = Math.round(performance.now() - startedAt);
    settingsMs = Math.round(phases.settingsMs);
    sessionMs = Math.round(phases.sessionMs);
}

export function reportLaunchReady(): void {
    void getAppRuntime().backend.app.launchReady({
        bootstrapMs,
        renderMs: Math.round(performance.now() - startedAt),
        settingsMs,
        sessionMs,
    });
}
