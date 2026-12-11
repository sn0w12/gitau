import { useRef } from "react";
import type { ReactNode } from "react";

import { selectSortableGroupState } from "../core/selectors";
import type { Accept, DragAxis, SortableGroupState } from "../core/types";
import { useIsoLayoutEffect } from "../hooks/use-iso-layout-effect";
import { useDragSnapshot } from "../hooks/use-store";
import { mergeProps, useRender } from "../render/use-render";
import type { ComponentProps, PropsRecord } from "../render/use-render";
import { useDndContext } from "./context";
import { SortableGroupContext } from "./group-context";

export interface DndSortableGroupState {
    disabled: boolean;
    dragging: boolean;
    over: boolean;
}

export interface DndSortableGroupProps extends Omit<
    ComponentProps<"div", DndSortableGroupState>,
    "children"
> {
    id: string;
    axis?: DragAxis | undefined;
    accept?: Accept | undefined;
    disabled?: boolean | undefined;
    children?:
        | ReactNode
        | ((state: SortableGroupState) => ReactNode)
        | undefined;
}

interface MirrorEntry {
    signature: string;
    rect: DOMRect;
}

interface Mirror {
    signature: string;
    entries: Map<string, MirrorEntry>;
}

export function DndSortableGroup(props: DndSortableGroupProps) {
    const {
        id,
        axis = "y",
        accept,
        disabled = false,
        children,
        render,
        ...elementProps
    } = props;

    const { store, registry } = useDndContext("Dnd.SortableGroup");
    const snapshot = useDragSnapshot(store);
    const elementRef = useRef<HTMLElement | null>(null);
    const mirrorRef = useRef<Mirror>({
        signature: "",
        entries: new Map(),
    });
    const animationsRef = useRef<Animation[]>([]);
    const draggingRef = useRef(false);
    const graceRef = useRef(false);

    useIsoLayoutEffect(() => {
        const element = elementRef.current;
        if (!element) return;
        return registry.registerGroup({
            id,
            element,
            axis,
            accept,
            disabled,
        });
    }, [registry, id, axis, accept, disabled]);

    const state = selectSortableGroupState(snapshot, id);
    const isOver = state.isOver;
    const isDragging = state.isDragging;

    useIsoLayoutEffect(() => {
        const element = elementRef.current;
        if (!element) return;
        const wasDragging = draggingRef.current;
        const interacting =
            snapshot.status === "dragging" || wasDragging || graceRef.current;
        graceRef.current = snapshot.status === "dragging" || wasDragging;
        draggingRef.current = snapshot.status === "dragging";

        const entries = registry
            .getSortables(id)
            .filter((entry) => entry.element.isConnected)
            .filter(
                (entry) =>
                    !(
                        snapshot.status === "dragging" &&
                        snapshot.source?.group === id &&
                        snapshot.source.id === entry.id
                    ) && !store.isLanding(id, entry.id)
            );

        const signatures = new Map<string, string>();
        const signatureParts: string[] = [];
        for (const entry of entries) {
            const node = entry.element;
            const signature = `${node.offsetLeft}:${node.offsetTop}:${node.offsetWidth}:${node.offsetHeight}`;
            signatures.set(entry.key, signature);
            signatureParts.push(`${entry.key}|${signature}`);
        }
        const signature = signatureParts.join(";");
        const mirror = mirrorRef.current;

        if (signature === mirror.signature) {
            const animating = animationsRef.current.some(
                (animation) => animation.playState === "running"
            );
            if (!animating) {
                for (const entry of entries) {
                    const stored = mirror.entries.get(entry.key);
                    if (stored) {
                        stored.rect = entry.element.getBoundingClientRect();
                    }
                }
            }
            return;
        }

        const visual = new Map<string, DOMRect>();
        for (const entry of entries) {
            visual.set(entry.key, entry.element.getBoundingClientRect());
        }

        for (const animation of animationsRef.current) animation.cancel();
        animationsRef.current = [];

        const nextEntries = new Map<string, MirrorEntry>();
        for (const entry of entries) {
            const rect = entry.element.getBoundingClientRect();
            nextEntries.set(entry.key, {
                signature: signatures.get(entry.key) ?? "",
                rect,
            });
            const previous = mirror.entries.get(entry.key);
            const before = visual.get(entry.key);
            if (!previous || !before) continue;
            const dx =
                previous.rect.left + (before.left - rect.left) - rect.left;
            const dy = previous.rect.top + (before.top - rect.top) - rect.top;
            if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
                continue;
            }
            if (!interacting || typeof entry.element.animate !== "function") {
                continue;
            }
            animationsRef.current.push(
                entry.element.animate(
                    [
                        { transform: `translate(${dx}px, ${dy}px)` },
                        { transform: "translate(0px, 0px)" },
                    ],
                    {
                        duration: 180,
                        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
                    }
                )
            );
        }

        mirror.signature = signature;
        mirror.entries = nextEntries;
    });

    useIsoLayoutEffect(
        () => () => {
            for (const animation of animationsRef.current) animation.cancel();
            animationsRef.current = [];
        },
        []
    );

    return (
        <SortableGroupContext.Provider value={{ id, axis, accept }}>
            {useRender({
                defaultTagName: "div",
                render,
                ref: elementRef,
                state: { disabled, dragging: isDragging, over: isOver },
                props: mergeProps(
                    {
                        "data-dnd-group": id,
                        children:
                            typeof children === "function"
                                ? children(state)
                                : children,
                    },
                    elementProps as PropsRecord
                ),
            })}
        </SortableGroupContext.Provider>
    );
}
