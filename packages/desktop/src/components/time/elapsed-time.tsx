import { useSyncExternalStore } from "react";

import { Scritto } from "@/components/ui/scritto";

const TICK_MS = 1_000;

let now = Date.now();
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function readClock(): number {
    return now;
}

function subscribeToClock(listener: () => void): () => void {
    if (listeners.size === 0) {
        now = Date.now();
        timer = setInterval(() => {
            now = Date.now();
            for (const notify of listeners) notify();
        }, TICK_MS);
    }
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && timer !== null) {
            clearInterval(timer);
            timer = null;
        }
    };
}

function formatElapsed(ms: number): string {
    const total = Math.floor(ms / 1_000);
    if (total < 60) return `${total}s`;
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    if (minutes < 60)
        return rest === 0 ? `${minutes}m` : `${minutes}m ${rest}s`;
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function ElapsedTime({ since }: { since: number }) {
    const at = useSyncExternalStore(subscribeToClock, readClock, readClock);
    return <Scritto value={formatElapsed(Math.max(0, at - since))} />;
}
