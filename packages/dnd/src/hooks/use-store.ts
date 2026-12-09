import { useSyncExternalStore } from "react";

import type { DragSnapshot, DragStore } from "../core/store";

export function useDragSnapshot(store: DragStore): DragSnapshot {
    return useSyncExternalStore(
        store.subscribe,
        store.getSnapshot,
        store.getSnapshot
    );
}
