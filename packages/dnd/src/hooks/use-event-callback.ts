import { useCallback, useRef } from "react";

import { useIsoLayoutEffect } from "./use-iso-layout-effect";

/** Returns a stable function that always calls the latest `fn`. */
export function useEventCallback<Args extends unknown[], Result>(
    fn: (...args: Args) => Result
): (...args: Args) => Result {
    const ref = useRef(fn);
    useIsoLayoutEffect(() => {
        ref.current = fn;
    });
    return useCallback((...args: Args) => ref.current(...args), []);
}
