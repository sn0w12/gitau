import type { DndRegistry } from "../core/registry";
import type { DragAxisConstraint, DragBounds } from "../core/types";

export interface BoundsContext {
    element: HTMLElement;
    group: string;
    registry: DndRegistry;
}

function isElement(value: unknown): value is HTMLElement {
    return (
        typeof value === "object" &&
        value !== null &&
        typeof (value as HTMLElement).getBoundingClientRect === "function"
    );
}

export function resolveBounds(
    bounds: DragBounds | undefined,
    context: BoundsContext
): DOMRect | null {
    if (bounds === undefined) return null;
    if (typeof bounds === "function") return bounds();
    if (typeof bounds === "string") {
        if (bounds === "window") {
            if (typeof window === "undefined") return null;
            return new DOMRect(0, 0, window.innerWidth, window.innerHeight);
        }
        if (bounds === "parent") {
            return (
                context.element.parentElement?.getBoundingClientRect() ?? null
            );
        }
        return (
            context.registry
                .getGroup(context.group)
                ?.element.getBoundingClientRect() ?? null
        );
    }
    if ("current" in bounds && !isElement(bounds)) {
        const element = bounds.current;
        return element ? element.getBoundingClientRect() : null;
    }
    if (isElement(bounds)) return bounds.getBoundingClientRect();
    return null;
}

function clamp(value: number, min: number, max: number): number {
    if (min > max) return 0;
    return Math.min(Math.max(value, min), max);
}

/** Zeroes the locked axis and keeps the lifted rect inside `bounds`. */
export function constrainDelta(
    dx: number,
    dy: number,
    rect: DOMRect,
    bounds: DOMRect | null,
    axis: DragAxisConstraint
): { dx: number; dy: number } {
    let nextX = axis === "y" ? 0 : dx;
    let nextY = axis === "x" ? 0 : dy;
    if (bounds !== null) {
        if (axis !== "y") {
            nextX = clamp(
                nextX,
                bounds.left - rect.left,
                bounds.right - rect.right
            );
        }
        if (axis !== "x") {
            nextY = clamp(
                nextY,
                bounds.top - rect.top,
                bounds.bottom - rect.bottom
            );
        }
    }
    return { dx: nextX, dy: nextY };
}
