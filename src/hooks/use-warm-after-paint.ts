import { useEffect, useState } from "react";

/** Rows that fit the first screen and start their data work immediately. */
export const EAGER_REPO_COUNT = 12;

/**
 * Flips to true once the first frame has had a chance to paint. Surfaces use
 * it to start background data work for offscreen rows without competing with
 * the initial render.
 */
export function useWarmAfterPaint(): boolean {
    const [warm, setWarm] = useState(false);

    useEffect(() => {
        const run = () => setWarm(true);
        if ("requestIdleCallback" in window) {
            const id = window.requestIdleCallback(run, { timeout: 250 });
            return () => window.cancelIdleCallback(id);
        }
        const frame = requestAnimationFrame(run);
        return () => cancelAnimationFrame(frame);
    }, []);

    return warm;
}
