import { useCallback, useRef } from "react";
import type { MutableRefObject, Ref } from "react";

import { useIsoLayoutEffect } from "./use-iso-layout-effect";

/** Merges refs into one stable callback ref. */
export function useMergeRefs<T>(
    refs: Array<Ref<T> | undefined>
): (node: T | null) => void {
    const refsRef = useRef(refs);
    useIsoLayoutEffect(() => {
        refsRef.current = refs;
    });
    return useCallback((node: T | null) => {
        for (const ref of refsRef.current) {
            if (!ref) continue;
            if (typeof ref === "function") ref(node);
            // oxlint-disable-next-line react/immutability
            else (ref as MutableRefObject<T | null>).current = node;
        }
    }, []);
}
