import { describe, expect, it, vi } from "vitest";

import { DragStore } from "../src/core/store";
import type { DragSource, DropTarget } from "../src/core/types";
import { NO_MODIFIERS } from "../src/core/types";

const source: DragSource = {
    id: "a",
    group: "g",
    index: 0,
    type: "repo",
    data: undefined,
    element: document.createElement("div"),
    rect: new DOMRect(0, 0, 10, 10),
};

const target: DropTarget = {
    group: "g",
    index: 1,
    insertionIndex: 2,
    element: document.createElement("div"),
};

describe("DragStore", () => {
    it("starts, targets, and ends a drag with stable no-ops", () => {
        const store = new DragStore();
        const listener = vi.fn();
        store.subscribe(listener);

        store.start(source, NO_MODIFIERS);
        expect(store.getSnapshot().status).toBe("dragging");
        expect(store.getSnapshot().source).toBe(source);
        expect(listener).toHaveBeenCalledTimes(1);

        const started = store.getSnapshot();
        store.setTarget(target);
        expect(store.getSnapshot().target).toBe(target);
        expect(listener).toHaveBeenCalledTimes(2);

        const targeted = store.getSnapshot();
        store.setTarget({ ...target });
        expect(store.getSnapshot()).toBe(targeted);
        store.setModifiers(NO_MODIFIERS);
        expect(store.getSnapshot()).toBe(targeted);

        store.end();
        expect(store.getSnapshot().status).toBe("idle");
        expect(store.getSnapshot().source).toBeNull();
        expect(store.getSnapshot().target).toBeNull();
        expect(listener).toHaveBeenCalledTimes(3);
        expect(started).not.toBe(store.getSnapshot());
    });

    it("tracks modifier changes", () => {
        const store = new DragStore();
        store.start(source, NO_MODIFIERS);
        store.setModifiers({ ...NO_MODIFIERS, shift: true });
        expect(store.getSnapshot().modifiers.shift).toBe(true);
    });

    it("can start with an initial target", () => {
        const store = new DragStore();
        store.start(source, NO_MODIFIERS, target);
        expect(store.getSnapshot().target).toBe(target);
    });

    it("marks a landing item until cleared", () => {
        const store = new DragStore();
        expect(store.isLanding("g", "a")).toBe(false);
        store.beginLanding("g", "a");
        expect(store.isLanding("g", "a")).toBe(true);
        expect(store.isLanding("g", "b")).toBe(false);
        store.endLanding();
        expect(store.isLanding("g", "a")).toBe(false);
    });
});
