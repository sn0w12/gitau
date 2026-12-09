import { useDndContext } from "./components/context";
import { DndRoot } from "./components/root";
import { DndSortable } from "./components/sortable";
import { DndSortableGroup } from "./components/sortable-group";
import { selectSortableGroupState } from "./core/selectors";
import type { DragSnapshot } from "./core/store";
import type { SortableGroupState } from "./core/types";
import { useDragSnapshot } from "./hooks/use-store";

export const Dnd = {
    Root: DndRoot,
    Sortable: DndSortable,
    SortableGroup: DndSortableGroup,
} as const;

export function useDragState(): DragSnapshot {
    const { store } = useDndContext("useDragState");
    return useDragSnapshot(store);
}

export function useSortableGroup(group: string): SortableGroupState {
    return selectSortableGroupState(useDragState(), group);
}

export { mergeProps } from "./render/merge-props";
export { useRender } from "./render/use-render";

export type { PropsRecord } from "./render/merge-props";
export type { ComponentProps, RenderFn, RenderProp } from "./render/use-render";
export type { DragSnapshot } from "./core/store";
export type { DndRootProps, DndRootState } from "./components/root";
export type {
    DndSortableGroupProps,
    DndSortableGroupState,
} from "./components/sortable-group";
export type { DndSortableProps } from "./components/sortable";
export type {
    Accept,
    DragAxis,
    DragAxisConstraint,
    DragBounds,
    DragEndEvent,
    DragModifiers,
    DragMoveEvent,
    DragOverEvent,
    DragSource,
    DragStartEvent,
    DropTarget,
    SortableGroupState,
    SortableState,
    UniqueIdentifier,
} from "./core/types";
