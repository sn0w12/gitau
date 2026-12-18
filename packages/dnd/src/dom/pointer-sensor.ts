import { flushSync } from "react-dom";

import { insertionIndex, visualInsertionIndex } from "../core/geometry";
import type { DraggedGeometry } from "../core/geometry";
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

const NO_DRAG =
    'input, textarea, select, [contenteditable="true"], [data-dnd-no-drag]';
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
        options: PointerSensorOptions,
        gridRects: ReadonlyMap<string, Map<string, DOMRect>> | null = null,
        groupBounds: ReadonlyMap<string, DOMRect> | null = null,
        dragged: DraggedGeometry | null = null
    ): DropTarget | null => {
        const group = options.registry.findGroupAtPoint(
            x,
            y,
            source,
            groupBounds
        );
        if (!group) return null;
        const items = options.registry
            .getSortables(group.id)
            .filter((entry) => entry.element.isConnected);
        const reduced = insertionIndex(
            items,
            x,
            y,
            group.axis,
            source.group === group.id ? source.id : null,
            group.axis === "grid" ? (gridRects?.get(group.id) ?? null) : null,
            dragged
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
        if (target && target.closest(NO_DRAG)) return;
        if (entry.handle && !(target && entry.handle.contains(target))) {
            return;
        }

        const element = entry.element;
        const previousTouchAction = element.style.touchAction;
        element.style.touchAction = "none";
        const previousUserSelect = element.style.userSelect;
        const previousCursor = document.body.style.cursor;
        const previousBodyUserSelect = document.body.style.userSelect;
        document.body.style.cursor = "grabbing";

        const pointerId = event.pointerId;
        const startX = event.clientX;
        const startY = event.clientY;
        let lastX = startX;
        let lastY = startY;
        let directionX = 0;
        let directionY = 0;
        let active = false;
        let lift: LiftedElement | null = null;
        let stopScroll: (() => void) | null = null;
        let currentModifiers: DragModifiers = modifiersFromEvent(event);
        let source: DragSource | null = null;
        let startRect: DOMRect | null = null;
        let dragOffsetX = 0;
        let dragOffsetY = 0;
        let axis: DragAxisConstraint = options.axis;
        let bounds: DOMRect | null = null;
        let gridRects: Map<string, Map<string, DOMRect>> | null = null;
        let groupBounds: Map<string, DOMRect> | null = null;
        let stopClickSuppression: (() => void) | null = null;
        let cleaned = false;

        const trackPointer = (x: number, y: number) => {
            if (x !== lastX) directionX = x > lastX ? 1 : -1;
            if (y !== lastY) directionY = y > lastY ? 1 : -1;
            lastX = x;
            lastY = y;
        };

        const moveTo = (dx: number, dy: number) => {
            if (!lift || !startRect) return;
            const next = constrainDelta(dx, dy, startRect, bounds, axis);
            dragOffsetX = next.dx;
            dragOffsetY = next.dy;
            lift.move(next.dx, next.dy);
        };

        const draggedGeometry = (): DraggedGeometry | null => {
            if (!startRect) return null;
            return {
                rect: new DOMRect(
                    startRect.left + dragOffsetX,
                    startRect.top + dragOffsetY,
                    startRect.width,
                    startRect.height
                ),
                deltaX: directionX,
                deltaY: directionY,
            };
        };

        const preventNativeDrag = (nativeEvent: DragEvent) => {
            nativeEvent.preventDefault();
        };

        const cleanup = () => {
            if (cleaned) return;
            cleaned = true;
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
            window.removeEventListener("pointercancel", cancel);
            window.removeEventListener("keydown", keydown);
            window.removeEventListener("keyup", keyup);
            window.removeEventListener("blur", blur);
            window.removeEventListener("dragstart", preventNativeDrag, true);
            stopScroll?.();
            stopScroll = null;
            element.style.touchAction = previousTouchAction;
            element.style.userSelect = previousUserSelect;
            document.body.style.cursor = previousCursor;
            document.body.style.userSelect = previousBodyUserSelect;
            if (stopClickSuppression) {
                const remove = stopClickSuppression;
                stopClickSuppression = null;
                setTimeout(remove, 0);
            }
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
                const finalTarget = resolve(
                    lastX,
                    lastY,
                    dragSource,
                    options,
                    gridRects,
                    groupBounds,
                    draggedGeometry()
                );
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
            const suppressClick = (clickEvent: MouseEvent) => {
                clickEvent.preventDefault();
                clickEvent.stopPropagation();
                stopClickSuppression?.();
            };
            window.addEventListener("click", suppressClick, true);
            stopClickSuppression = () => {
                window.removeEventListener("click", suppressClick, true);
                stopClickSuppression = null;
            };
            element.style.userSelect = "none";
            document.body.style.userSelect = "none";
            if (typeof element.setPointerCapture === "function") {
                try {
                    element.setPointerCapture(pointerId);
                } catch {
                    // Synthetic pointers in tests have no capture target.
                }
            }
            const rect = element.getBoundingClientRect();
            startRect = rect;
            axis = entry.axis ?? options.axis;
            bounds = resolveBounds(entry.bounds ?? options.bounds, {
                element,
                group: entry.group,
                registry: options.registry,
            });
            const dragSource: DragSource = {
                id: entry.id,
                group: entry.group,
                index: entry.index,
                type: entry.type,
                data: entry.data,
                element,
                rect,
            };
            gridRects = new Map();
            groupBounds = new Map();
            for (const group of options.registry.getGroups()) {
                groupBounds.set(
                    group.id,
                    options.registry.getGroupBounds(group)
                );
                if (group.axis !== "grid") continue;
                const entries = new Map<string, DOMRect>();
                for (const item of options.registry.getSortables(group.id)) {
                    entries.set(item.key, item.element.getBoundingClientRect());
                }
                gridRects.set(group.id, entries);
            }
            lift = liftElement(element, { topLayer: options.topLayer });
            const initial = resolve(
                lastX,
                lastY,
                dragSource,
                options,
                gridRects,
                groupBounds,
                draggedGeometry()
            );
            source = dragSource;
            flushSync(() => {
                options.store.start(dragSource, currentModifiers, initial);
            });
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
            trackPointer(moveEvent.clientX, moveEvent.clientY);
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
            const target = resolve(
                lastX,
                lastY,
                dragSource,
                options,
                gridRects,
                groupBounds,
                draggedGeometry()
            );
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
            trackPointer(upEvent.clientX, upEvent.clientY);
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
        window.addEventListener("dragstart", preventNativeDrag, true);
    };

    return {
        start,
        destroy() {
            for (const cleanup of activeGestures) cleanup();
            activeGestures.clear();
        },
    };
}
