import type { RefObject } from "react";

export type UniqueIdentifier = string | number;

export type DragAxis = "x" | "y" | "grid";

export type DragAxisConstraint = "x" | "y" | "both";

export type DragBounds =
    | "window"
    | "parent"
    | "group"
    | HTMLElement
    | RefObject<HTMLElement | null>
    | (() => DOMRect | null);

export interface DragModifiers {
    shift: boolean;
    alt: boolean;
    ctrl: boolean;
    meta: boolean;
}

export interface DragSource {
    id: UniqueIdentifier;
    group: string;
    index: number;
    type: string;
    data: unknown;
    element: HTMLElement;
    rect: DOMRect;
}

export interface DropTarget {
    group: string;
    /** Insertion index once the dragged item is removed from the list. */
    index: number;
    /** Insertion index in the rendered list, including the dragged item's slot. */
    insertionIndex: number;
    element: HTMLElement;
}

export type Accept =
    | string
    | readonly string[]
    | ((source: DragSource) => boolean);

export interface DragStartEvent {
    source: DragSource;
    modifiers: DragModifiers;
    nativeEvent: Event;
}

export interface DragMoveEvent {
    source: DragSource;
    target: DropTarget | null;
    modifiers: DragModifiers;
    nativeEvent: Event;
}

export interface DragOverEvent extends DragMoveEvent {
    previous: DropTarget | null;
}

export interface DragEndEvent {
    source: DragSource;
    target: DropTarget | null;
    canceled: boolean;
    modifiers: DragModifiers;
    nativeEvent: Event | null;
}

export interface SortableGroupState {
    group: string;
    isOver: boolean;
    isDragging: boolean;
    insertionIndex: number | null;
    placeholderIndex: number | null;
    index: number | null;
    target: DropTarget | null;
    source: DragSource | null;
}

export interface SortableState {
    dragging: boolean;
    disabled: boolean;
}

export function acceptsSource(
    accept: Accept | undefined,
    source: DragSource
): boolean {
    if (accept === undefined) return true;
    if (typeof accept === "string") return accept === source.type;
    if (Array.isArray(accept)) return accept.includes(source.type);
    return (accept as (source: DragSource) => boolean)(source);
}

export const NO_MODIFIERS: DragModifiers = {
    shift: false,
    alt: false,
    ctrl: false,
    meta: false,
};

export function modifiersFromEvent(
    event: MouseEvent | PointerEvent | KeyboardEvent
): DragModifiers {
    return {
        shift: event.shiftKey,
        alt: event.altKey,
        ctrl: event.ctrlKey,
        meta: event.metaKey,
    };
}

export function modifiersEqual(
    left: DragModifiers,
    right: DragModifiers
): boolean {
    return (
        left.shift === right.shift &&
        left.alt === right.alt &&
        left.ctrl === right.ctrl &&
        left.meta === right.meta
    );
}
