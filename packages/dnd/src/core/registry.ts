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

function area(element: HTMLElement): number {
    const rect = element.getBoundingClientRect();
    return rect.width * rect.height;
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

    findGroupAtPoint(
        x: number,
        y: number,
        source: DragSource
    ): GroupEntry | null {
        let match: GroupEntry | null = null;
        let matchArea = Number.POSITIVE_INFINITY;
        for (const group of this.groups.values()) {
            if (group.disabled) continue;
            if (!acceptsSource(group.accept, source)) continue;
            const rect = group.element.getBoundingClientRect();
            if (
                x < rect.left ||
                x > rect.right ||
                y < rect.top ||
                y > rect.bottom
            ) {
                continue;
            }
            const size = area(group.element);
            if (size < matchArea) {
                match = group;
                matchArea = size;
            }
        }
        return match;
    }
}
