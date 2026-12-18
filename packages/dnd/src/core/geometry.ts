import type { SortableEntry } from "./registry";
import type { DragAxis, UniqueIdentifier } from "./types";

function isExcluded(
    item: SortableEntry,
    exclude: UniqueIdentifier | null
): boolean {
    return exclude !== null && item.id === exclude;
}

export interface DraggedGeometry {
    rect: DOMRect;
    deltaX: number;
    deltaY: number;
}

function axisCoordinate(
    x: number,
    y: number,
    axis: "x" | "y",
    dragged: DraggedGeometry | null | undefined
): number {
    if (!dragged) return axis === "x" ? x : y;
    if (axis === "x") {
        if (dragged.deltaX > 0) return dragged.rect.right;
        if (dragged.deltaX < 0) return dragged.rect.left;
        return x;
    }
    if (dragged.deltaY > 0) return dragged.rect.bottom;
    if (dragged.deltaY < 0) return dragged.rect.top;
    return y;
}

export function insertionIndex(
    items: readonly SortableEntry[],
    x: number,
    y: number,
    axis: DragAxis,
    exclude: UniqueIdentifier | null,
    rects?: ReadonlyMap<string, DOMRect> | null,
    dragged?: DraggedGeometry | null
): number {
    if (axis === "grid") {
        return gridInsertionIndex(items, x, y, exclude, rects, dragged);
    }
    const coordinate = axisCoordinate(x, y, axis, dragged);
    let index = 0;
    for (const item of items) {
        if (isExcluded(item, exclude)) continue;
        const rect = item.element.getBoundingClientRect();
        const midpoint =
            axis === "x"
                ? rect.left + rect.width / 2
                : rect.top + rect.height / 2;
        if (coordinate < midpoint) break;
        index += 1;
    }
    return index;
}

/**
 * Nearest card center picks the target slot in the original grid. When the
 * source is part of the group its original slot stays a candidate, so pickup
 * never jumps and slot order maps straight to the reduced insertion index.
 */
export function gridInsertionIndex(
    items: readonly SortableEntry[],
    x: number,
    y: number,
    exclude: UniqueIdentifier | null,
    rects?: ReadonlyMap<string, DOMRect> | null,
    dragged?: DraggedGeometry | null
): number {
    if (items.length === 0) return 0;
    const pointX = dragged ? dragged.rect.left + dragged.rect.width / 2 : x;
    const pointY = dragged ? dragged.rect.top + dragged.rect.height / 2 : y;

    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    let bestRect: DOMRect | null = null;
    let sourceInGroup = false;
    for (const [index, item] of items.entries()) {
        if (isExcluded(item, exclude)) sourceInGroup = true;
        const rect =
            rects?.get(item.key) ?? item.element.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const distance = (pointX - centerX) ** 2 + (pointY - centerY) ** 2;
        if (distance < bestDistance) {
            bestIndex = index;
            bestDistance = distance;
            bestRect = rect;
        }
    }
    if (bestRect === null) return 0;
    if (sourceInGroup) return bestIndex;

    const centerX = bestRect.left + bestRect.width / 2;
    const centerY = bestRect.top + bestRect.height / 2;
    const vertical = pointY - centerY;
    const after =
        Math.abs(vertical) > bestRect.height / 3
            ? vertical > 0
            : pointX > centerX;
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
