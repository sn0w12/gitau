import type { SortableEntry } from "./registry";
import type { DragAxis, UniqueIdentifier } from "./types";

export function insertionIndex(
    items: readonly SortableEntry[],
    x: number,
    y: number,
    axis: DragAxis,
    exclude: UniqueIdentifier | null
): number {
    let index = 0;
    for (const item of items) {
        if (exclude !== null && item.id === exclude) continue;
        const rect = item.element.getBoundingClientRect();
        const midpoint =
            axis === "x"
                ? rect.left + rect.width / 2
                : rect.top + rect.height / 2;
        const coordinate = axis === "x" ? x : y;
        if (coordinate < midpoint) break;
        index += 1;
    }
    return index;
}

export function visualInsertionIndex(
    reducedIndex: number,
    sourceGroup: string,
    sourceIndex: number,
    targetGroup: string
): number {
    if (targetGroup !== sourceGroup) return reducedIndex;
    return reducedIndex < sourceIndex ? reducedIndex : reducedIndex + 1;
}
