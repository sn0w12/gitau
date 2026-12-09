import { useMemo, useRef, useState } from "react";

import { DndRegistry } from "../core/registry";
import { DragStore } from "../core/store";
import type {
    DragAxisConstraint,
    DragBounds,
    DragEndEvent,
    DragMoveEvent,
    DragOverEvent,
    DragStartEvent,
} from "../core/types";
import { createPointerSensor } from "../dom/pointer-sensor";
import { useEventCallback } from "../hooks/use-event-callback";
import { useIsoLayoutEffect } from "../hooks/use-iso-layout-effect";
import { useDragSnapshot } from "../hooks/use-store";
import { mergeProps, useRender } from "../render/use-render";
import type { ComponentProps, PropsRecord } from "../render/use-render";
import { DndContext } from "./context";
import type { DndContextValue } from "./context";

export interface DndRootState {
    dragging: boolean;
    disabled: boolean;
}

export interface DndRootProps extends Omit<
    ComponentProps<"div", DndRootState>,
    "onDragStart" | "onDragMove" | "onDragOver" | "onDragEnd"
> {
    activationDistance?: number | undefined;
    topLayer?: boolean | undefined;
    autoScroll?: boolean | undefined;
    autoScrollEdge?: number | undefined;
    autoScrollSpeed?: number | undefined;
    axis?: DragAxisConstraint | undefined;
    bounds?: DragBounds | undefined;
    disabled?: boolean | undefined;
    onDragStart?: ((event: DragStartEvent) => void) | undefined;
    onDragMove?: ((event: DragMoveEvent) => void) | undefined;
    onDragOver?: ((event: DragOverEvent) => void) | undefined;
    onDragEnd?: ((event: DragEndEvent) => void) | undefined;
}

export function DndRoot(props: DndRootProps) {
    const {
        activationDistance = 4,
        topLayer = true,
        autoScroll = true,
        autoScrollEdge = 32,
        autoScrollSpeed = 12,
        axis = "both",
        bounds,
        disabled = false,
        onDragStart,
        onDragMove,
        onDragOver,
        onDragEnd,
        render,
        children,
        ...elementProps
    } = props;

    const [store] = useState(() => new DragStore());
    const [registry] = useState(() => new DndRegistry());

    const [announcement, setAnnouncement] = useState("");
    const snapshot = useDragSnapshot(store);
    const announce = useEventCallback((message: string) => {
        setAnnouncement(message);
    });

    const options = {
        store,
        registry,
        activationDistance,
        topLayer,
        autoScroll,
        autoScrollEdge,
        autoScrollSpeed,
        disabled,
        axis,
        bounds,
        announce,
        callbacks: {
            current: {
                onDragStart,
                onDragMove,
                onDragOver,
                onDragEnd,
            },
        },
    };
    const optionsRef = useRef(options);
    useIsoLayoutEffect(() => {
        optionsRef.current = options;
    });
    // oxlint-disable-next-line react/refs
    const [sensor] = useState(() =>
        createPointerSensor(() => optionsRef.current)
    );

    useIsoLayoutEffect(() => () => sensor.destroy(), [sensor]);

    const contextValue = useMemo<DndContextValue>(
        () => ({
            store,
            registry,
            disabled,
            startDrag: (event, entry) => sensor.start(event, entry),
            announce,
        }),
        [store, registry, disabled, sensor, announce]
    );

    return (
        <DndContext.Provider value={contextValue}>
            {useRender({
                defaultTagName: "div",
                render,
                state: {
                    dragging: snapshot.status === "dragging",
                    disabled,
                },
                props: mergeProps(
                    {
                        "data-dnd-root": "",
                        children: (
                            <>
                                {children}
                                <span
                                    aria-live="polite"
                                    role="status"
                                    style={{
                                        position: "absolute",
                                        width: 1,
                                        height: 1,
                                        margin: -1,
                                        padding: 0,
                                        overflow: "hidden",
                                        clip: "rect(0 0 0 0)",
                                        whiteSpace: "nowrap",
                                        border: 0,
                                    }}
                                >
                                    {announcement}
                                </span>
                            </>
                        ),
                    },
                    elementProps as PropsRecord
                ),
            })}
        </DndContext.Provider>
    );
}
