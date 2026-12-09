import { useRef } from "react";
import type {
    PointerEvent as ReactPointerEvent,
    ReactNode,
    RefObject,
} from "react";

import { sortableKey } from "../core/registry";
import type { SortableEntry } from "../core/registry";
import type {
    DragAxisConstraint,
    DragBounds,
    SortableState,
    UniqueIdentifier,
} from "../core/types";
import { useEventCallback } from "../hooks/use-event-callback";
import { useIsoLayoutEffect } from "../hooks/use-iso-layout-effect";
import { useDragSnapshot } from "../hooks/use-store";
import { mergeProps, useRender } from "../render/use-render";
import type { ComponentProps, PropsRecord } from "../render/use-render";
import { useDndContext } from "./context";
import { useSortableGroupContext } from "./group-context";

export interface DndSortableProps extends Omit<
    ComponentProps<"div", SortableState>,
    "children" | "id"
> {
    id: UniqueIdentifier;
    index: number;
    group?: string | undefined;
    type?: string | undefined;
    data?: unknown;
    label?: string | undefined;
    disabled?: boolean | undefined;
    handle?: RefObject<HTMLElement | null> | undefined;
    axis?: DragAxisConstraint | undefined;
    bounds?: DragBounds | undefined;
    children?: ReactNode | ((state: SortableState) => ReactNode) | undefined;
}

export function DndSortable(props: DndSortableProps) {
    const {
        id,
        index,
        group: groupProp,
        type = "item",
        data,
        label,
        disabled = false,
        handle,
        axis,
        bounds,
        children,
        render,
        ...elementProps
    } = props;

    const context = useDndContext("Dnd.Sortable");
    const groupContext = useSortableGroupContext();
    const group = groupProp ?? groupContext?.id;
    if (!group) {
        throw new Error(
            "Dnd.Sortable needs a group prop or a parent <Dnd.SortableGroup>."
        );
    }

    const { store, registry } = context;
    const snapshot = useDragSnapshot(store);
    const elementRef = useRef<HTMLElement | null>(null);
    const entryRef = useRef<SortableEntry | null>(null);

    const key = sortableKey(group, id);

    useIsoLayoutEffect(() => {
        const element = elementRef.current;
        if (!element) return;
        const entry: SortableEntry = {
            id,
            key,
            group,
            index,
            type,
            data,
            element,
            disabled,
            handle: handle?.current ?? null,
            label,
            axis,
            bounds,
        };
        entryRef.current = entry;
        return registry.registerSortable(entry);
    }, [registry, key, id, group, index, type, disabled, handle, axis, bounds]);

    useIsoLayoutEffect(() => {
        const entry = entryRef.current;
        if (!entry) return;
        entry.data = data;
        entry.label = label;
        entry.handle = handle?.current ?? null;
    });

    const isDragging =
        snapshot.status === "dragging" &&
        snapshot.source?.id === id &&
        snapshot.source.group === group;
    const state: SortableState = {
        isDragging,
        disabled: disabled || context.disabled,
    };

    const handlePointerDown = useEventCallback(
        (event: ReactPointerEvent<HTMLElement>) => {
            const entry = entryRef.current;
            if (!entry) return;
            context.startDrag(event.nativeEvent, entry);
        }
    );

    return useRender({
        defaultTagName: "div",
        render,
        ref: elementRef,
        state,
        props: mergeProps(
            {
                "data-dnd-id": String(id),
                "data-dnd-group": group,
                "data-dnd-type": type,
                onPointerDown: handlePointerDown,
                onDragStart: (event: Event) => event.preventDefault(),
                children:
                    typeof children === "function" ? children(state) : children,
            },
            elementProps as PropsRecord
        ),
    });
}
