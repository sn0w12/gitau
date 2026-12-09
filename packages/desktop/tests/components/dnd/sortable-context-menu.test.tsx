// @vitest-environment jsdom
import { Dnd } from "@gitau/dnd";
import type { DragEndEvent } from "@gitau/dnd";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";

afterEach(cleanup);

function mockRects(container: HTMLElement) {
    const rects: Record<string, DOMRect> = {
        a: new DOMRect(0, 0, 100, 50),
        b: new DOMRect(100, 0, 100, 50),
    };
    for (const element of container.querySelectorAll<HTMLElement>(
        "[data-dnd-id]"
    )) {
        element.getBoundingClientRect = () =>
            rects[element.dataset.dndId ?? ""] ?? new DOMRect();
    }
}

function Card({ id, index }: { id: string; index: number }) {
    return (
        <ContextMenu>
            <ContextMenuTrigger
                render={
                    <Dnd.Sortable id={id} index={index} type="pinned">
                        <div>Card {id}</div>
                    </Dnd.Sortable>
                }
            />
        </ContextMenu>
    );
}

describe("sortable inside a context menu trigger", () => {
    it("starts and finishes a drag through the trigger", () => {
        const onEnd = vi.fn<(event: DragEndEvent) => void>();
        const { container } = render(
            <Dnd.Root autoScroll={false} onDragEnd={onEnd}>
                <Dnd.SortableGroup
                    accept="pinned"
                    axis="grid"
                    className="contents"
                    id="pinned"
                >
                    <Card id="a" index={0} />
                    <Card id="b" index={1} />
                </Dnd.SortableGroup>
            </Dnd.Root>
        );
        mockRects(container);
        const card = container.querySelector<HTMLElement>('[data-dnd-id="a"]')!;

        fireEvent.pointerDown(card, {
            button: 0,
            pointerId: 1,
            clientX: 50,
            clientY: 25,
        });
        fireEvent.pointerMove(card, {
            pointerId: 1,
            clientX: 160,
            clientY: 25,
        });
        fireEvent.pointerUp(card, {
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
