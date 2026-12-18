// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dnd } from "../src";
import type { DragEndEvent, DragStartEvent } from "../src";

afterEach(cleanup);

function rectFor(id: string): DOMRect {
    if (id === "a") return new DOMRect(0, 0, 200, 20);
    if (id === "b") return new DOMRect(0, 20, 200, 20);
    return new DOMRect(0, 0, 200, 40);
}

function mockRects(container: HTMLElement) {
    const group = container.querySelector<HTMLElement>(
        '[data-dnd-group="g"]:not([data-dnd-id])'
    );
    if (group) group.getBoundingClientRect = () => rectFor("group");
    for (const element of container.querySelectorAll<HTMLElement>(
        "[data-dnd-id]"
    )) {
        element.getBoundingClientRect = () =>
            rectFor(element.dataset.dndId ?? "");
    }
}

function Harness({
    onStart,
    onEnd,
    disabled = false,
}: {
    onStart?: (event: DragStartEvent) => void;
    onEnd?: (event: DragEndEvent) => void;
    disabled?: boolean;
}) {
    return (
        <Dnd.Root autoScroll={false} onDragEnd={onEnd} onDragStart={onStart}>
            <Dnd.SortableGroup id="g">
                <Dnd.Sortable disabled={disabled} id="a" index={0}>
                    A
                </Dnd.Sortable>
                <Dnd.Sortable id="b" index={1}>
                    B
                </Dnd.Sortable>
            </Dnd.SortableGroup>
        </Dnd.Root>
    );
}

function mockGridRects(container: HTMLElement) {
    const rects: Record<string, DOMRect> = {
        a: new DOMRect(0, 0, 100, 50),
        b: new DOMRect(100, 0, 100, 50),
        c: new DOMRect(0, 50, 100, 50),
        d: new DOMRect(100, 50, 100, 50),
    };
    for (const element of container.querySelectorAll<HTMLElement>(
        "[data-dnd-id]"
    )) {
        element.getBoundingClientRect = () =>
            rects[element.dataset.dndId ?? ""] ?? new DOMRect();
    }
}

function GridHarness({ onEnd }: { onEnd: (event: DragEndEvent) => void }) {
    return (
        <Dnd.Root autoScroll={false} onDragEnd={onEnd}>
            <div className="grid">
                <Dnd.SortableGroup
                    accept="pinned"
                    axis="grid"
                    className="contents"
                    id="pinned"
                >
                    <Dnd.Sortable id="a" index={0} type="pinned">
                        A
                    </Dnd.Sortable>
                    <Dnd.Sortable id="b" index={1} type="pinned">
                        B
                    </Dnd.Sortable>
                </Dnd.SortableGroup>
                <Dnd.SortableGroup
                    accept="unpinned"
                    axis="grid"
                    className="contents"
                    id="unpinned"
                >
                    <Dnd.Sortable id="c" index={0} type="unpinned">
                        C
                    </Dnd.Sortable>
                    <Dnd.Sortable id="d" index={1} type="unpinned">
                        D
                    </Dnd.Sortable>
                </Dnd.SortableGroup>
            </div>
        </Dnd.Root>
    );
}

describe("Dnd.Sortable grid groups", () => {
    it("targets a display-contents group and reports the grid index", () => {
        const onEnd = vi.fn<(event: DragEndEvent) => void>();
        const { container } = render(<GridHarness onEnd={onEnd} />);
        mockGridRects(container);
        const a = container.querySelector<HTMLElement>('[data-dnd-id="a"]')!;

        fireEvent.pointerDown(a, {
            button: 0,
            pointerId: 1,
            clientX: 50,
            clientY: 25,
        });
        fireEvent.pointerMove(a, {
            pointerId: 1,
            clientX: 160,
            clientY: 25,
        });
        fireEvent.pointerUp(a, {
            pointerId: 1,
            clientX: 160,
            clientY: 25,
        });

        expect(onEnd).toHaveBeenCalledTimes(1);
        expect(onEnd.mock.calls[0]?.[0]?.target).toMatchObject({
            group: "pinned",
            index: 1,
        });
    });
});

describe("Dnd.Sortable wide horizontal items", () => {
    it("moves a wide tab past a small one after a short drag", () => {
        const onEnd = vi.fn<(event: DragEndEvent) => void>();
        const { container } = render(
            <Dnd.Root
                autoScroll={false}
                axis="x"
                bounds="group"
                onDragEnd={onEnd}
            >
                <Dnd.SortableGroup axis="x" id="tabs">
                    <Dnd.Sortable id="wide" index={0}>
                        Wide
                    </Dnd.Sortable>
                    <Dnd.Sortable id="small" index={1}>
                        Small
                    </Dnd.Sortable>
                </Dnd.SortableGroup>
            </Dnd.Root>
        );
        const group = container.querySelector<HTMLElement>(
            '[data-dnd-group="tabs"]:not([data-dnd-id])'
        )!;
        group.getBoundingClientRect = () => new DOMRect(0, 0, 280, 20);
        const wide = container.querySelector<HTMLElement>(
            '[data-dnd-id="wide"]'
        )!;
        wide.getBoundingClientRect = () => new DOMRect(0, 0, 240, 20);
        const small = container.querySelector<HTMLElement>(
            '[data-dnd-id="small"]'
        )!;
        small.getBoundingClientRect = () => new DOMRect(240, 0, 40, 20);

        fireEvent.pointerDown(wide, {
            button: 0,
            pointerId: 1,
            clientX: 10,
            clientY: 10,
        });
        fireEvent.pointerMove(wide, {
            pointerId: 1,
            clientX: 30,
            clientY: 10,
        });
        fireEvent.pointerUp(wide, {
            pointerId: 1,
            clientX: 30,
            clientY: 10,
        });

        expect(onEnd).toHaveBeenCalledTimes(1);
        expect(onEnd.mock.calls[0]?.[0]?.target).toMatchObject({
            group: "tabs",
            index: 1,
        });
    });
});

describe("Dnd.Sortable", () => {
    it("lifts the real element and reports the reduced insertion index", () => {
        const onStart = vi.fn<(event: DragStartEvent) => void>();
        const onEnd = vi.fn<(event: DragEndEvent) => void>();
        const { container } = render(
            <Harness onEnd={onEnd} onStart={onStart} />
        );
        mockRects(container);
        const a = container.querySelector<HTMLElement>('[data-dnd-id="a"]')!;

        fireEvent.pointerDown(a, {
            button: 0,
            pointerId: 1,
            clientX: 10,
            clientY: 10,
        });
        fireEvent.pointerMove(a, {
            pointerId: 1,
            clientX: 10,
            clientY: 30,
        });

        expect(onStart).toHaveBeenCalledTimes(1);
        expect(a.style.position).toBe("fixed");
        expect(a.style.left).toBe("0px");

        fireEvent.pointerUp(a, {
            pointerId: 1,
            clientX: 10,
            clientY: 30,
        });

        expect(onEnd).toHaveBeenCalledTimes(1);
        const end = onEnd.mock.calls[0]?.[0];
        expect(end?.canceled).toBe(false);
        expect(end?.source.id).toBe("a");
        expect(end?.target).toMatchObject({
            group: "g",
            index: 1,
            insertionIndex: 2,
        });
        expect(a.style.position).toBe("");
    });

    it("reads shift from the release event", () => {
        const onEnd = vi.fn<(event: DragEndEvent) => void>();
        const { container } = render(<Harness onEnd={onEnd} />);
        mockRects(container);
        const a = container.querySelector<HTMLElement>('[data-dnd-id="a"]')!;

        fireEvent.pointerDown(a, {
            button: 0,
            pointerId: 1,
            clientX: 10,
            clientY: 10,
        });
        fireEvent.pointerMove(a, {
            pointerId: 1,
            clientX: 10,
            clientY: 30,
            shiftKey: true,
        });
        fireEvent.pointerUp(a, {
            pointerId: 1,
            clientX: 10,
            clientY: 30,
            shiftKey: true,
        });

        expect(onEnd.mock.calls[0]?.[0]?.modifiers.shift).toBe(true);
    });

    it("locks the lifted element to the configured axis", () => {
        const { container } = render(
            <Dnd.Root autoScroll={false}>
                <Dnd.SortableGroup id="g">
                    <Dnd.Sortable axis="x" id="a" index={0}>
                        A
                    </Dnd.Sortable>
                </Dnd.SortableGroup>
            </Dnd.Root>
        );
        mockRects(container);
        const a = container.querySelector<HTMLElement>('[data-dnd-id="a"]')!;

        fireEvent.pointerDown(a, {
            button: 0,
            pointerId: 1,
            clientX: 10,
            clientY: 10,
        });
        fireEvent.pointerMove(a, {
            pointerId: 1,
            clientX: 30,
            clientY: 40,
        });

        expect(a.style.transform).toBe("translate(20px, 0px)");
    });

    it("does not suppress a click when no drag starts", async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
        const { container } = render(<Harness />);
        mockRects(container);
        const a = container.querySelector<HTMLElement>('[data-dnd-id="a"]')!;

        fireEvent.pointerDown(a, {
            button: 0,
            pointerId: 1,
            clientX: 10,
            clientY: 10,
        });
        fireEvent.pointerUp(a, {
            pointerId: 1,
            clientX: 10,
            clientY: 10,
        });

        const click = new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
        });
        a.dispatchEvent(click);
        expect(click.defaultPrevented).toBe(false);
    });

    it("suppresses the click that follows a drag", () => {
        const { container } = render(<Harness />);
        mockRects(container);
        const a = container.querySelector<HTMLElement>('[data-dnd-id="a"]')!;

        fireEvent.pointerDown(a, {
            button: 0,
            pointerId: 1,
            clientX: 10,
            clientY: 10,
        });
        fireEvent.pointerMove(a, {
            pointerId: 1,
            clientX: 10,
            clientY: 30,
        });
        fireEvent.pointerUp(a, {
            pointerId: 1,
            clientX: 10,
            clientY: 30,
        });

        const click = new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
        });
        a.dispatchEvent(click);
        expect(click.defaultPrevented).toBe(true);
    });

    it("does not start from opted-out controls", () => {
        const onStart = vi.fn();
        const onEnd = vi.fn();
        const { container } = render(
            <Dnd.Root onDragEnd={onEnd} onDragStart={onStart}>
                <Dnd.SortableGroup id="g">
                    <Dnd.Sortable id="a" index={0}>
                        <button data-dnd-no-drag type="button">
                            Remove
                        </button>
                    </Dnd.Sortable>
                </Dnd.SortableGroup>
            </Dnd.Root>
        );
        mockRects(container);
        const button = container.querySelector("button")!;

        fireEvent.pointerDown(button, {
            button: 0,
            pointerId: 1,
            clientX: 10,
            clientY: 10,
        });
        fireEvent.pointerMove(button, {
            pointerId: 1,
            clientX: 10,
            clientY: 30,
        });
        fireEvent.pointerUp(button, {
            pointerId: 1,
            clientX: 10,
            clientY: 30,
        });

        expect(onStart).not.toHaveBeenCalled();
        expect(onEnd).not.toHaveBeenCalled();
    });

    it("ignores disabled sortables", () => {
        const onStart = vi.fn();
        const onEnd = vi.fn();
        const { container } = render(
            <Harness disabled onEnd={onEnd} onStart={onStart} />
        );
        mockRects(container);
        const a = container.querySelector<HTMLElement>('[data-dnd-id="a"]')!;

        fireEvent.pointerDown(a, {
            button: 0,
            pointerId: 1,
            clientX: 10,
            clientY: 10,
        });
        fireEvent.pointerMove(a, {
            pointerId: 1,
            clientX: 10,
            clientY: 30,
        });
        fireEvent.pointerUp(a, {
            pointerId: 1,
            clientX: 10,
            clientY: 30,
        });

        expect(onStart).not.toHaveBeenCalled();
        expect(onEnd).not.toHaveBeenCalled();
    });
});
