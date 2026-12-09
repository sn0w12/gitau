import { createContext, useContext } from "react";

import type { DndRegistry, SortableEntry } from "../core/registry";
import type { DragStore } from "../core/store";

export interface DndContextValue {
    store: DragStore;
    registry: DndRegistry;
    disabled: boolean;
    startDrag(event: PointerEvent, entry: SortableEntry): void;
    announce(message: string): void;
}

export const DndContext = createContext<DndContextValue | null>(null);

export function useDndContext(component: string): DndContextValue {
    const context = useContext(DndContext);
    if (context === null) {
        throw new Error(
            `Dnd: ${component} must be rendered inside <Dnd.Root>.`
        );
    }
    return context;
}
