import { flushSync } from "react-dom";

import { insertionIndex, visualInsertionIndex } from "../core/geometry";
import type { DndRegistry, SortableEntry } from "../core/registry";
import type { DragStore } from "../core/store";
import type {
    DragAxisConstraint,
    DragBounds,
    DragEndEvent,
    DragModifiers,
    DragMoveEvent,
    DragOverEvent,
    DragSource,
    DragStartEvent,
    DropTarget,
} from "../core/types";
import { modifiersFromEvent } from "../core/types";
import { startAutoScroll } from "./autoscroll";
import { resolveBounds, constrainDelta } from "./constrain";
import { liftElement } from "./lift";
import type { LiftedElement } from "./lift";

const INTERACTIVE =
    'button, input, textarea, select, a[href], [contenteditable="true"], [data-dnd-no-drag]';
const GLIDE_EASING = "cubic-bezier(0.23, 1, 0.32, 1)";
const GLIDE_DURATION = 180;

export interface PointerSensorCallbacks {
    onDragStart?: ((event: DragStartEvent) => void) | undefined;
    onDragMove?: ((event: DragMoveEvent) => void) | undefined;
    onDragOver?: ((event: DragOverEvent) => void) | undefined;
    onDragEnd?: ((event: DragEndEvent) => void) | undefined;
}

export interface PointerSensorOptions {
    store: DragStore;
    registry: DndRegistry;
    activationDistance: number;
    topLayer: boolean;
    autoScroll: boolean;
    autoScrollEdge: number;
    autoScrollSpeed: number;
    disabled: boolean;
    axis: DragAxisConstraint;
    bounds: DragBounds | undefined;
    callbacks: { current: PointerSensorCallbacks };
    announce?: ((message: string) => void) | undefined;
}

export interface PointerSensor {
    start(event: PointerEvent, entry: SortableEntry): void;
    destroy(): void;
}

function targetEqual(
    left: DropTarget | null,
    right: DropTarget | null
): boolean {
    if (left === right) return true;
    if (left === null || right === null) return false;
    return (
        left.group === right.group &&
        left.index === right.index &&
        left.insertionIndex === right.insertionIndex
    );
}

function labelOf(entry: SortableEntry): string {
    return (
        entry.label ??
        entry.element.getAttribute("aria-label") ??
        entry.element.textContent?.trim().slice(0, 80) ??
        "item"
    );
}

function findElement(group: string, id: string): HTMLElement | null {
    for (const element of document.querySelectorAll<HTMLElement>(
        "[data-dnd-id]"
    )) {
        if (
            element.dataset.dndGroup === group &&
            element.dataset.dndId === id
        ) {
            return element;
        }
    }
    return null;
}

function glide(element: HTMLElement, from: DOMRect): void {
    if (typeof element.animate !== "function") return;
    const to = element.getBoundingClientRect();
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    element.animate(
        [
            { transform: `translate(${dx}px, ${dy}px)` },
            { transform: "translate(0px, 0px)" },
        ],
        {
            duration: GLIDE_DURATION,
            easing: GLIDE_EASING,
        }
    );
}

export function createPointerSensor(
    optionsSource: PointerSensorOptions | (() => PointerSensorOptions)
): PointerSensor {
    const activeGestures = new Set<() => void>();

    const resolve = (
        x: number,
        y: number,
        source: DragSource,
        options: PointerSensorOptions
    ): DropTarget | null => {
        const group = options.registry.findGroupAtPoint(x, y, source);
        if (!group) return null;
        const items = options.registry
            .getSortables(group.id)
            .filter((entry) => entry.element.isConnected);
        const reduced = insertionIndex(
            items,
            x,
            y,
            group.axis,
            source.group === group.id ? source.id : null
        );
        return {
            group: group.id,
            index: reduced,
            insertionIndex: visualInsertionIndex(
                reduced,
                source.group,
                source.index,
                group.id
            ),
            element: group.element,
        };
    };

    const start = (event: PointerEvent, entry: SortableEntry): void => {
        const options =
            typeof optionsSource === "function"
                ? optionsSource()
                : optionsSource;
        if (options.disabled || entry.disabled) return;
        if (options.store.getSnapshot().status !== "idle") return;
        if (event.button !== 0) return;

        const target = event.target as Element | null;
        if (target && target.closest(INTERACTIVE)) return;
        if (entry.handle && !(target && entry.handle.contains(target))) {
            return;
        }

        event.preventDefault();
        const element = entry.element;
        const previousTouchAction = element.style.touchAction;
        element.style.touchAction = "none";
        const previousCursor = document.body.style.cursor;
        document.body.style.cursor = "grabbing";

        const pointerId = event.pointerId;
        const startX = event.clientX;
        const startY = event.clientY;
        let lastX = startX;
        let lastY = startY;
        let active = false;
        let lift: LiftedElement | null = null;
        let stopScroll: (() => void) | null = null;
        let currentModifiers: DragModifiers = modifiersFromEvent(event);
        let source: DragSource | null = null;
        let startRect: DOMRect | null = null;
        let axis: DragAxisConstraint = options.axis;
        let bounds: DOMRect | null = null;
        let cleaned = false;

        const moveTo = (dx: number, dy: number) => {
            if (!lift || !startRect) return;
            const next = constrainDelta(dx, dy, startRect, bounds, axis);
            lift.move(next.dx, next.dy);
        };

        if (typeof element.setPointerCapture === "function") {
            try {
                element.setPointerCapture(pointerId);
            } catch {
                // Synthetic pointers in tests have no capture target.
            }
        }

        const cleanup = () => {
            if (cleaned) return;
            cleaned = true;
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
            window.removeEventListener("pointercancel", cancel);
            window.removeEventListener("keydown", keydown);
            window.removeEventListener("keyup", keyup);
            window.removeEventListener("blur", blur);
            stopScroll?.();
            stopScroll = null;
            element.style.touchAction = previousTouchAction;
            document.body.style.cursor = previousCursor;
            activeGestures.delete(cleanup);
        };

        const finish = (canceled: boolean, nativeEvent: Event | null) => {
            if (!active) {
                cleanup();
                return;
            }
            const state = options.store.getSnapshot();
            const dragSource = source ?? state.source;
            if (!dragSource) {
                cleanup();
                return;
            }
            if (!canceled) {
                const finalTarget = resolve(lastX, lastY, dragSource, options);
                options.store.setTarget(finalTarget);
            }
            const stateTarget = options.store.getSnapshot().target;
            const finalTarget = canceled ? null : stateTarget;
            const from = lift?.rect() ?? element.getBoundingClientRect();
            lift?.restore();
            lift = null;
            cleanup();

            const endEvent: DragEndEvent = {
                source: dragSource,
                target: finalTarget,
                canceled,
                modifiers: currentModifiers,
                nativeEvent,
            };
            flushSync(() => {
                options.store.end();
                if (finalTarget) {
                    options.store.beginLanding(
                        finalTarget.group,
                        dragSource.id
                    );
                }
                options.callbacks.current.onDragEnd?.(endEvent);
            });

            const id = String(dragSource.id);
            const landed = finalTarget
                ? findElement(finalTarget.group, id)
                : findElement(dragSource.group, id);
            if (landed) glide(landed, from);
            options.store.endLanding();
            options.announce?.(
                canceled
                    ? "Dragging canceled"
                    : finalTarget
                      ? `Dropped ${labelOf(entry)}`
                      : `Dropped ${labelOf(entry)} in place`
            );
        };

        const activate = () => {
            if (active) return;
            active = true;
            const rect = element.getBoundingClientRect();
            startRect = rect;
            axis = entry.axis ?? options.axis;
            bounds = resolveBounds(entry.bounds ?? options.bounds, {
                element,
                group: entry.group,
                registry: options.registry,
            });
            lift = liftElement(element, { topLayer: options.topLayer });
            const dragSource: DragSource = {
                id: entry.id,
                group: entry.group,
                index: entry.index,
                type: entry.type,
                data: entry.data,
                element,
                rect,
            };
            source = dragSource;
            options.store.start(dragSource, currentModifiers);
            const initial = resolve(lastX, lastY, dragSource, options);
            options.store.setTarget(initial);
            options.callbacks.current.onDragStart?.({
                source: dragSource,
                modifiers: currentModifiers,
                nativeEvent: event,
            });
            options.announce?.(`Picked up ${labelOf(entry)}`);
            if (options.autoScroll) {
                stopScroll = startAutoScroll(
                    () => options.store.getSnapshot().target?.element ?? null,
                    () => ({ x: lastX, y: lastY }),
                    {
                        edge: options.autoScrollEdge,
                        speed: options.autoScrollSpeed,
                    }
                );
            }
        };

        const move = (moveEvent: PointerEvent) => {
            if (moveEvent.pointerId !== pointerId) return;
            lastX = moveEvent.clientX;
            lastY = moveEvent.clientY;
            currentModifiers = modifiersFromEvent(moveEvent);
            if (!active) {
                const dx = lastX - startX;
                const dy = lastY - startY;
                if (Math.hypot(dx, dy) < options.activationDistance) return;
                activate();
                moveTo(dx, dy);
                return;
            }
            options.store.setModifiers(currentModifiers);
            moveTo(lastX - startX, lastY - startY);
            const dragSource = source;
            if (!dragSource) return;
            const previous = options.store.getSnapshot().target;
            const target = resolve(lastX, lastY, dragSource, options);
            options.store.setTarget(target);
            if (!targetEqual(previous, target)) {
                options.callbacks.current.onDragOver?.({
                    source: dragSource,
                    target,
                    previous,
                    modifiers: currentModifiers,
                    nativeEvent: moveEvent,
                });
            }
            options.callbacks.current.onDragMove?.({
                source: dragSource,
                target,
                modifiers: currentModifiers,
                nativeEvent: moveEvent,
            });
        };

        const up = (upEvent: PointerEvent) => {
            if (upEvent.pointerId !== pointerId) return;
            lastX = upEvent.clientX;
            lastY = upEvent.clientY;
            currentModifiers = modifiersFromEvent(upEvent);
            if (!active) {
                cleanup();
                return;
            }
            finish(false, upEvent);
        };

        const cancel = (cancelEvent: PointerEvent) => {
            if (cancelEvent.pointerId !== pointerId) return;
            if (!active) {
                cleanup();
                return;
            }
            finish(true, cancelEvent);
        };

        const keydown = (keyEvent: KeyboardEvent) => {
            if (keyEvent.key === "Escape") {
                keyEvent.preventDefault();
                finish(true, keyEvent);
                return;
            }
            if (active) {
                options.store.setModifiers(modifiersFromEvent(keyEvent));
            }
        };

        const keyup = (keyEvent: KeyboardEvent) => {
            if (active) {
                options.store.setModifiers(modifiersFromEvent(keyEvent));
            }
        };

        const blur = () => {
            if (active) finish(true, null);
        };

        activeGestures.add(cleanup);
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", cancel);
        window.addEventListener("keydown", keydown);
        window.addEventListener("keyup", keyup);
        window.addEventListener("blur", blur);
    };

    return {
        start,
        destroy() {
            for (const cleanup of activeGestures) cleanup();
            activeGestures.clear();
        },
    };
}
