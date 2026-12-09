import { describe, expect, it } from "vitest";

import { insertionIndex, visualInsertionIndex } from "../src/core/geometry";
import type { SortableEntry } from "../src/core/registry";
import { constrainDelta } from "../src/dom/constrain";

function entry(id: string, rect: DOMRect): SortableEntry {
    return {
        id,
        key: id,
        group: "g",
        index: 0,
        type: "item",
        data: undefined,
        element: {
            getBoundingClientRect: () => rect,
        } as unknown as HTMLElement,
        disabled: false,
        handle: null,
        label: undefined,
        axis: undefined,
        bounds: undefined,
    };
}

describe("insertionIndex", () => {
    const items = [
        entry("a", new DOMRect(0, 0, 100, 20)),
        entry("b", new DOMRect(0, 20, 100, 20)),
        entry("c", new DOMRect(0, 40, 100, 20)),
    ];

    it("counts midpoints above the pointer on the y axis", () => {
        expect(insertionIndex(items, 50, 0, "y", null)).toBe(0);
        expect(insertionIndex(items, 50, 10, "y", null)).toBe(1);
        expect(insertionIndex(items, 50, 15, "y", null)).toBe(1);
        expect(insertionIndex(items, 50, 35, "y", null)).toBe(2);
        expect(insertionIndex(items, 50, 80, "y", null)).toBe(3);
    });

    it("uses x midpoints on the x axis", () => {
        const columns = [
            entry("a", new DOMRect(0, 0, 20, 100)),
            entry("b", new DOMRect(20, 0, 20, 100)),
        ];
        expect(insertionIndex(columns, 5, 50, "x", null)).toBe(0);
        expect(insertionIndex(columns, 25, 50, "x", null)).toBe(1);
        expect(insertionIndex(columns, 80, 50, "x", null)).toBe(2);
    });

    it("excludes the dragged item from the count", () => {
        expect(insertionIndex(items, 50, 25, "y", "b")).toBe(1);
        expect(insertionIndex(items, 50, 25, "y", "a")).toBe(0);
        expect(insertionIndex(items, 50, 100, "y", "c")).toBe(2);
    });
});

describe("gridInsertionIndex", () => {
    const grid = [
        entry("a", new DOMRect(0, 0, 100, 50)),
        entry("b", new DOMRect(100, 0, 100, 50)),
        entry("c", new DOMRect(0, 50, 100, 50)),
        entry("d", new DOMRect(100, 50, 100, 50)),
    ];

    it("picks the slot before or after the nearest card", () => {
        expect(insertionIndex(grid, 50, 25, "grid", null)).toBe(0);
        expect(insertionIndex(grid, 60, 25, "grid", null)).toBe(1);
        expect(insertionIndex(grid, 50, 80, "grid", null)).toBe(2);
        expect(insertionIndex(grid, 150, 80, "grid", null)).toBe(3);
        expect(insertionIndex(grid, 160, 80, "grid", null)).toBe(4);
    });

    it("keeps the reduced list when the source is excluded", () => {
        expect(insertionIndex(grid, 50, 80, "grid", "a")).toBe(1);
        expect(insertionIndex(grid, 150, 80, "grid", "a")).toBe(2);
    });
});

describe("visualInsertionIndex", () => {
    it("adds back the dragged item's slot in the source group", () => {
        expect(visualInsertionIndex(0, "g", 1, "g")).toBe(0);
        expect(visualInsertionIndex(1, "g", 1, "g")).toBe(2);
        expect(visualInsertionIndex(2, "g", 1, "g")).toBe(3);
    });

    it("keeps the reduced index in another group", () => {
        expect(visualInsertionIndex(1, "a", 1, "b")).toBe(1);
    });
});

describe("constrainDelta", () => {
    const rect = new DOMRect(10, 10, 100, 20);
    const bounds = new DOMRect(0, 0, 200, 100);

    it("locks the cross axis", () => {
        expect(constrainDelta(40, 30, rect, null, "x")).toEqual({
            dx: 40,
            dy: 0,
        });
        expect(constrainDelta(40, 30, rect, null, "y")).toEqual({
            dx: 0,
            dy: 30,
        });
    });

    it("clamps the lifted rect inside the bounds", () => {
        expect(constrainDelta(150, -50, rect, bounds, "both")).toEqual({
            dx: 90,
            dy: -10,
        });
        expect(constrainDelta(-50, 150, rect, bounds, "both")).toEqual({
            dx: -10,
            dy: 70,
        });
    });

    it("does not move an axis the element already overflows", () => {
        const oversized = new DOMRect(0, 0, 300, 20);
        expect(constrainDelta(50, 20, oversized, bounds, "both")).toEqual({
            dx: 0,
            dy: 20,
        });
    });
});
