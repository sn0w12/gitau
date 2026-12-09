import { describe, expect, it } from "vitest";

import { DndRegistry, sortableKey } from "../src/core/registry";
import type { DragSource } from "../src/core/types";
import { acceptsSource } from "../src/core/types";

function element(rect: DOMRect): HTMLElement {
    return {
        getBoundingClientRect: () => rect,
    } as unknown as HTMLElement;
}

const source: DragSource = {
    id: "a",
    group: "g",
    index: 0,
    type: "repo",
    data: undefined,
    element: element(new DOMRect(0, 0, 10, 10)),
    rect: new DOMRect(0, 0, 10, 10),
};

describe("acceptsSource", () => {
    it("accepts everything without a filter", () => {
        expect(acceptsSource(undefined, source)).toBe(true);
    });

    it("matches a type, a list, or a predicate", () => {
        expect(acceptsSource("repo", source)).toBe(true);
        expect(acceptsSource("frame", source)).toBe(false);
        expect(acceptsSource(["frame", "repo"], source)).toBe(true);
        expect(acceptsSource((candidate) => candidate.id === "a", source)).toBe(
            true
        );
        expect(acceptsSource((candidate) => candidate.id === "b", source)).toBe(
            false
        );
    });
});

describe("DndRegistry", () => {
    it("keys sortables by group and id", () => {
        const registry = new DndRegistry();
        const node = element(new DOMRect(0, 0, 10, 10));
        const unregister = registry.registerSortable({
            id: "a",
            key: sortableKey("first", "a"),
            group: "first",
            index: 0,
            type: "repo",
            data: undefined,
            element: node,
            disabled: false,
            handle: null,
            label: undefined,
            axis: undefined,
            bounds: undefined,
        });
        registry.registerSortable({
            id: "a",
            key: sortableKey("second", "a"),
            group: "second",
            index: 0,
            type: "repo",
            data: undefined,
            element: node,
            disabled: false,
            handle: null,
            label: undefined,
            axis: undefined,
            bounds: undefined,
        });

        expect(registry.getElement("first", "a")).toBe(node);
        expect(registry.getElement("second", "a")).toBe(node);
        unregister();
        expect(registry.getElement("first", "a")).toBeNull();
        expect(registry.getElement("second", "a")).toBe(node);
    });

    it("sorts group items and skips disabled ones", () => {
        const registry = new DndRegistry();
        const node = element(new DOMRect(0, 0, 10, 10));
        for (const [id, index, disabled] of [
            ["b", 1, false],
            ["a", 0, false],
            ["c", 2, true],
        ] as const) {
            registry.registerSortable({
                id,
                key: sortableKey("g", id),
                group: "g",
                index,
                type: "repo",
                data: undefined,
                element: node,
                disabled,
                handle: null,
                label: undefined,
                axis: undefined,
                bounds: undefined,
            });
        }
        expect(registry.getSortables("g").map((entry) => entry.id)).toEqual([
            "a",
            "b",
        ]);
    });

    it("uses item bounds when a group has no box of its own", () => {
        const registry = new DndRegistry();
        registry.registerGroup({
            id: "grid",
            element: element(new DOMRect(0, 0, 0, 0)),
            axis: "grid",
            accept: "repo",
            disabled: false,
        });
        for (const [id, index, rect] of [
            ["a", 0, new DOMRect(0, 0, 100, 50)],
            ["b", 1, new DOMRect(100, 0, 100, 50)],
        ] as const) {
            registry.registerSortable({
                id,
                key: sortableKey("grid", id),
                group: "grid",
                index,
                type: "repo",
                data: undefined,
                element: element(rect),
                disabled: false,
                handle: null,
                label: undefined,
                axis: undefined,
                bounds: undefined,
            });
        }

        expect(registry.findGroupAtPoint(50, 25, source)?.id).toBe("grid");
        expect(registry.findGroupAtPoint(150, 25, source)?.id).toBe("grid");
        expect(registry.findGroupAtPoint(250, 25, source)).toBeNull();
    });

    it("picks the smallest accepting group under the pointer", () => {
        const registry = new DndRegistry();
        registry.registerGroup({
            id: "outer",
            element: element(new DOMRect(0, 0, 400, 400)),
            axis: "x",
            accept: undefined,
            disabled: false,
        });
        registry.registerGroup({
            id: "inner",
            element: element(new DOMRect(0, 0, 200, 200)),
            axis: "y",
            accept: "repo",
            disabled: false,
        });
        registry.registerGroup({
            id: "closed",
            element: element(new DOMRect(0, 0, 100, 100)),
            axis: "y",
            accept: "frame",
            disabled: false,
        });

        expect(registry.findGroupAtPoint(50, 50, source)?.id).toBe("inner");
        expect(registry.findGroupAtPoint(300, 300, source)?.id).toBe("outer");
        expect(registry.findGroupAtPoint(500, 500, source)).toBeNull();
    });
});
