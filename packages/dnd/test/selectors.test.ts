import { describe, expect, it } from "vitest";

import { selectSortableGroupState } from "../src/core/selectors";
import type { DragSnapshot } from "../src/core/store";
import type { DragSource, DropTarget } from "../src/core/types";
import { NO_MODIFIERS } from "../src/core/types";

const source: DragSource = {
    id: "a",
    group: "g",
    index: 2,
    type: "item",
    data: undefined,
    element: document.createElement("div"),
    rect: new DOMRect(0, 0, 10, 10),
};

const target: DropTarget = {
    group: "g",
    index: 1,
    insertionIndex: 1,
    element: document.createElement("div"),
};

function snapshot(patch: Partial<DragSnapshot>): DragSnapshot {
    return {
        status: "dragging",
        source,
        target: null,
        modifiers: NO_MODIFIERS,
        ...patch,
    };
}

describe("selectSortableGroupState", () => {
    it("uses the target insertion index for the placeholder", () => {
        const state = selectSortableGroupState(snapshot({ target }), "g");
        expect(state.placeholderIndex).toBe(1);
        expect(state.insertionIndex).toBe(1);
    });

    it("keeps the source slot when there is no target", () => {
        const state = selectSortableGroupState(snapshot({}), "g");
        expect(state.placeholderIndex).toBe(source.index);
        expect(
            selectSortableGroupState(snapshot({}), "other").placeholderIndex
        ).toBeNull();
    });

    it("closes the source slot when the target is another group", () => {
        const other = { ...target, group: "other" };
        const state = selectSortableGroupState(
            snapshot({ target: other }),
            "g"
        );
        expect(state.placeholderIndex).toBeNull();
        expect(
            selectSortableGroupState(snapshot({ target: other }), "other")
                .placeholderIndex
        ).toBe(other.insertionIndex);
    });
});
