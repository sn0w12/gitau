import { useEffect, useRef, useState } from "react";

import { recordClientSpan } from "@/lib/telemetry/client-telemetry";

/** Records one page from mount through its first paint. */
export function usePageTiming(name: string): void {
    const [startedAt] = useState(() => performance.now());
    const recorded = useRef(false);

    useEffect(() => {
        if (recorded.current) return;
        recorded.current = true;
        recordClientSpan(
            `ui.page.${name}`,
            startedAt,
            performance.now() - startedAt
        );
    }, [name, startedAt]);
}
