import type {
    Accept,
    DragAxis,
    DragAxisConstraint,
    DragBounds,
    DragSource,
    UniqueIdentifier,
} from "./types";
import { acceptsSource } from "./types";

export interface SortableEntry {
    id: UniqueIdentifier;
    key: string;
    group: string;
    index: number;
    type: string;
    data: unknown;
    element: HTMLElement;
    disabled: boolean;
    handle: HTMLElement | null;
    label: string | undefined;
    axis: DragAxisConstraint | undefined;
    bounds: DragBounds | undefined;
}

export interface GroupEntry {
    id: string;
    element: HTMLElement;
    axis: DragAxis;
    accept: Accept | undefined;
    disabled: boolean;
}

export function sortableKey(group: string, id: UniqueIdentifier): string {
    return `${group}\u0000${String(id)}`;
}

const GROUP_HIT_SLOP = 10;

function unionRect(elements: readonly HTMLElement[]): DOMRect | null {
    let left = Number.POSITIVE_INFINITY;
    let top = Number.POSITIVE_INFINITY;
    let right = Number.NEGATIVE_INFINITY;
    let bottom = Number.NEGATIVE_INFINITY;
    let found = false;
    for (const element of elements) {
        const rect = element.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;
        found = true;
        left = Math.min(left, rect.left);
        top = Math.min(top, rect.top);
        right = Math.max(right, rect.right);
        bottom = Math.max(bottom, rect.bottom);
    }
    return found ? new DOMRect(left, top, right - left, bottom - top) : null;
}

export class DndRegistry {
    private sortables = new Map<string, SortableEntry>();
    private groups = new Map<string, GroupEntry>();

    registerSortable(entry: SortableEntry): () => void {
        this.sortables.set(entry.key, entry);
        return () => {
            if (this.sortables.get(entry.key) === entry) {
                this.sortables.delete(entry.key);
            }
        };
    }

    registerGroup(entry: GroupEntry): () => void {
        this.groups.set(entry.id, entry);
        return () => {
            if (this.groups.get(entry.id) === entry) {
                this.groups.delete(entry.id);
            }
        };
    }

    getGroup(id: string): GroupEntry | undefined {
        return this.groups.get(id);
    }

    getGroups(): GroupEntry[] {
        return [...this.groups.values()];
    }

    getSortable(
        group: string,
        id: UniqueIdentifier
    ): SortableEntry | undefined {
        return this.sortables.get(sortableKey(group, id));
    }

    getElement(group: string, id: UniqueIdentifier): HTMLElement | null {
        return this.getSortable(group, id)?.element ?? null;
    }

    getSortables(group: string): SortableEntry[] {
        return [...this.sortables.values()]
            .filter((entry) => entry.group === group && !entry.disabled)
            .sort((left, right) => left.index - right.index);
    }

    getGroupBounds(group: GroupEntry): DOMRect {
        const rect = group.element.getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) return rect;
        return (
            unionRect(
                this.getSortables(group.id).map((entry) => entry.element)
            ) ?? rect
        );
    }

    findGroupAtPoint(
        x: number,
        y: number,
        source: DragSource,
        bounds?: ReadonlyMap<string, DOMRect> | null
    ): GroupEntry | null {
        let match: GroupEntry | null = null;
        let matchArea = Number.POSITIVE_INFINITY;
        for (const group of this.groups.values()) {
            if (group.disabled) continue;
            if (!acceptsSource(group.accept, source)) continue;
            const rect = bounds?.get(group.id) ?? this.getGroupBounds(group);
            if (
                x < rect.left - GROUP_HIT_SLOP ||
                x > rect.right + GROUP_HIT_SLOP ||
                y < rect.top - GROUP_HIT_SLOP ||
                y > rect.bottom + GROUP_HIT_SLOP
            ) {
                continue;
            }
            const size = rect.width * rect.height;
            if (size < matchArea) {
                match = group;
                matchArea = size;
            }
        }
        return match;
    }
}
