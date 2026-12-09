import type { SortableEntry } from "./registry";
import type { DragAxis, UniqueIdentifier } from "./types";

function isExcluded(
    item: SortableEntry,
    exclude: UniqueIdentifier | null
): boolean {
    return exclude !== null && item.id === exclude;
}

export function insertionIndex(
    items: readonly SortableEntry[],
    x: number,
    y: number,
    axis: DragAxis,
    exclude: UniqueIdentifier | null,
    rects?: ReadonlyMap<string, DOMRect> | null
): number {
    if (axis === "grid") {
        return gridInsertionIndex(items, x, y, exclude, rects);
    }
    let index = 0;
    for (const item of items) {
        if (isExcluded(item, exclude)) continue;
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

/** Nearest card center picks the slot; the pointer side picks before or after. */
export function gridInsertionIndex(
    items: readonly SortableEntry[],
    x: number,
    y: number,
    exclude: UniqueIdentifier | null,
    rects?: ReadonlyMap<string, DOMRect> | null
): number {
    const candidates = items.filter((item) => !isExcluded(item, exclude));
    if (candidates.length === 0) return 0;

    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    let bestRect: DOMRect | null = null;
    for (const [index, item] of candidates.entries()) {
        const rect =
            rects?.get(item.key) ?? item.element.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const distance = (x - centerX) ** 2 + (y - centerY) ** 2;
        if (distance < bestDistance) {
            bestIndex = index;
            bestDistance = distance;
            bestRect = rect;
        }
    }
    if (bestRect === null) return 0;

    const centerX = bestRect.left + bestRect.width / 2;
    const centerY = bestRect.top + bestRect.height / 2;
    const vertical = y - centerY;
    const after =
        Math.abs(vertical) > bestRect.height / 3 ? vertical > 0 : x > centerX;
    return bestIndex + (after ? 1 : 0);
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
