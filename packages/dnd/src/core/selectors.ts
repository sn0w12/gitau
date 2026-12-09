import type { DragSnapshot } from "./store";
import type { SortableGroupState } from "./types";

export function selectSortableGroupState(
    snapshot: DragSnapshot,
    group: string
): SortableGroupState {
    const target =
        snapshot.target !== null && snapshot.target.group === group
            ? snapshot.target
            : null;
    const placeholderIndex =
        snapshot.target !== null
            ? (target?.insertionIndex ?? null)
            : snapshot.source?.group === group
              ? snapshot.source.index
              : null;
    return {
        group,
        isOver: target !== null,
        isDragging:
            snapshot.status === "dragging" && snapshot.source?.group === group,
        insertionIndex: target?.insertionIndex ?? null,
        placeholderIndex,
        index: target?.index ?? null,
        target,
        source: snapshot.source,
    };
}
