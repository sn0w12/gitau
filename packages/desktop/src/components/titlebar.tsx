"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { Dnd } from "@gitau/dnd";
import { useSelector } from "@tanstack/react-store";
import {
    ArrowDownToLine,
    ChevronLeft,
    ChevronRight,
    Copy,
    Plus,
    X,
} from "lucide-react";
import type { ComponentType } from "react";
import { Fragment, memo, useCallback, useRef, useState } from "react";

import { useAppServices } from "@/contexts/services-context";
import { TabTitleContext } from "@/contexts/tab-title-context";
import { useActiveTabHistory } from "@/hooks/tabs/use-active-tab-router";
import {
    closeOtherTabsFully,
    closeTabFully,
    closeTabsToRightFully,
} from "@/lib/routing/tab-lifecycle";
import {
    openUpdateDialog,
    updaterController,
} from "@/lib/updates/update-manager";
import { cn } from "@/lib/utils";
import {
    activateTab,
    appStore,
    createTabRecord,
    DEFAULT_TAB_NAME,
    duplicateTab,
    moveTab,
    openTab,
    selectTabs,
} from "@/stores/app-store";
import type { TabRecord } from "@/stores/app-store";

import { AnimatedSize } from "./ui/animated-size";
import { Button } from "./ui/button";
import {
    ContextMenu,
    ContextMenuItem,
    ContextMenuItemSpacer,
    ContextMenuPopup,
    ContextMenuSeparator,
    ContextMenuShortcut,
    ContextMenuTrigger,
} from "./ui/context-menu";
import { ScrollArea } from "./ui/scroll-area";
import {
    TooltipCreateHandle,
    TooltipPayloadHost,
    TooltipProvider,
    TooltipTrigger,
} from "./ui/tooltip";

export function Titlebar() {
    return (
        <div
            className="relative z-30 flex shrink-0 flex-row overflow-hidden bg-transparent select-none"
            data-tauri-drag-region="deep"
            style={{
                width: "var(--titlebar-area-width, 100%)",
                height: "var(--titlebar-area-height, 2rem)",
                marginLeft: "var(--titlebar-area-x, 0px)",
            }}
        >
            <div
                className={cn(
                    "flex h-full min-w-0 items-center gap-1 pl-13",
                    "in-data-[window-controls-side=left]:pl-2",
                    "in-data-[window-controls-side=both]:pl-2",
                    "in-data-[platform=macos]:pl-20"
                )}
            >
                <TitlebarHistory />
                <TitlebarTabList />
            </div>
        </div>
    );
}

const handle = TooltipCreateHandle<ComponentType>();
const BackContent = () => {
    return <span>Go Back</span>;
};
const ForwardContent = () => {
    return <span>Go Forward</span>;
};
const updateContent = () => {
    return <span>Install Update</span>;
};

export function TitlebarHistory() {
    // Drives the ACTIVE TAB's memory history, not the shell router's.
    const history = useActiveTabHistory();
    const updateAvailable = useSelector(
        updaterController.store,
        (state) => state.status === "available"
    );

    return (
        <div className="flex items-center gap-1" data-slot="titlebar-history">
            <TooltipProvider>
                <TooltipTrigger
                    handle={handle}
                    payload={BackContent}
                    render={
                        <Button
                            size="icon-xs"
                            variant="ghost"
                            disabled={!history.canGoBack}
                            onClick={() => {
                                history.back();
                            }}
                            style={
                                !history.canGoBack
                                    ? { opacity: "64%", pointerEvents: "none" }
                                    : {}
                            }
                            render={
                                <span role="button">
                                    <ChevronLeft />
                                </span>
                            }
                        />
                    }
                />
                <TooltipTrigger
                    handle={handle}
                    payload={ForwardContent}
                    render={
                        <Button
                            size="icon-xs"
                            variant="ghost"
                            disabled={!history.canGoForward}
                            onClick={() => {
                                history.forward();
                            }}
                            style={
                                !history.canGoForward
                                    ? { opacity: "64%", pointerEvents: "none" }
                                    : {}
                            }
                            render={
                                <span role="button">
                                    <ChevronRight />
                                </span>
                            }
                        />
                    }
                />
                {updateAvailable ? (
                    <TooltipTrigger
                        handle={handle}
                        payload={updateContent}
                        render={
                            <Button
                                size="pill"
                                variant="info"
                                className="mr-0.5"
                                aria-label="Install Update"
                                onClick={() => openUpdateDialog()}
                                render={
                                    <span role="button">
                                        <ArrowDownToLine className="size-3.5" />
                                    </span>
                                }
                            />
                        }
                    />
                ) : null}

                <TooltipPayloadHost handle={handle} />
            </TooltipProvider>
        </div>
    );
}

export function TitlebarTabList() {
    const tabs = useSelector(appStore, selectTabs);
    const activeTabId = useSelector(appStore, (state) => state.activeTabId);
    const viewportRef = useRef<HTMLDivElement | null>(null);
    const [hoveredTabId, setHoveredTabId] = useState<string | null>(null);
    const [newTabHovered, setNewTabHovered] = useState(false);

    const lastTabId = tabs.at(-1)?.tabId ?? null;
    const handleLastHover = useCallback(
        (hovered: boolean) => setHoveredTabId(hovered ? lastTabId : null),
        [lastTabId]
    );
    const hideDivider =
        newTabHovered ||
        (lastTabId !== null &&
            (activeTabId === lastTabId || hoveredTabId === lastTabId));

    // Standard mouse wheels only scroll vertically; translate that into
    // horizontal tab scrolling, since the viewport is a plain overflow box.
    const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
        const viewport = viewportRef.current;
        if (!viewport || viewport.scrollWidth <= viewport.clientWidth + 1) {
            return;
        }
        event.preventDefault();
        const line = event.deltaMode === 1 ? 16 : 1;
        const delta = event.deltaX !== 0 ? event.deltaX : event.deltaY * line;
        viewport.scrollLeft += delta;
    };

    return (
        <Dnd.Root
            axis="x"
            bounds="group"
            onDragEnd={(event) => {
                if (event.canceled || event.target === null) return;
                if (event.source.type !== "tab") return;
                moveTab(String(event.source.id), event.target.index);
            }}
            render={<div className="contents" />}
        >
            <TabsPrimitive.Root
                className="flex min-w-0 flex-1 flex-col gap-2"
                data-slot="tabs"
                value={activeTabId ?? ""}
                onValueChange={(value) => {
                    if (typeof value === "string" && value) activateTab(value);
                }}
            >
                <TabsPrimitive.List
                    className="relative z-10 flex min-w-0 flex-1 items-center"
                    data-slot="tabs-list"
                >
                    <ScrollArea
                        className="-ml-3 min-w-0 flex-1"
                        viewportRef={viewportRef}
                        onWheel={handleWheel}
                        scrollBar={false}
                        scrollFade
                        overscrollContain
                    >
                        <Dnd.SortableGroup
                            accept="tab"
                            axis="x"
                            id="tabs"
                            render={
                                <div
                                    data-slot="tabs-strip"
                                    className="flex w-max flex-nowrap items-center gap-1 pt-1 pr-4 pl-3"
                                />
                            }
                        >
                            {({ placeholderIndex, source }) => (
                                <>
                                    {tabs.map((tab, index) => (
                                        <Fragment key={tab.tabId}>
                                            {placeholderIndex === index ? (
                                                <div
                                                    className="shrink-0"
                                                    style={{
                                                        width:
                                                            source?.rect
                                                                .width ?? 0,
                                                    }}
                                                />
                                            ) : null}
                                            <TitlebarTabContextMenu
                                                tab={tab}
                                                index={index}
                                                onHoverChange={
                                                    index === tabs.length - 1
                                                        ? handleLastHover
                                                        : undefined
                                                }
                                            />
                                        </Fragment>
                                    ))}
                                    {placeholderIndex === tabs.length ? (
                                        <div
                                            className="shrink-0"
                                            style={{
                                                width: source?.rect.width ?? 0,
                                            }}
                                        />
                                    ) : null}
                                </>
                            )}
                        </Dnd.SortableGroup>
                    </ScrollArea>
                    <div
                        className={cn(
                            "mr-0.5 -ml-3.75 h-3 w-px bg-muted transition-opacity",
                            hideDivider && "opacity-0"
                        )}
                    />
                    <TitlebarNewTab onHoverChange={setNewTabHovered} />
                </TabsPrimitive.List>
            </TabsPrimitive.Root>
        </Dnd.Root>
    );
}

type CornerDirection =
    | "bottom-left"
    | "bottom-right"
    | "top-left"
    | "top-right";

interface CornerProps extends React.ComponentProps<"svg"> {
    size?: number;
    direction?: CornerDirection;
    className?: string;
    color?: string;
}

/** Rounded notch bridging the active tab into the inset below it. */
function Corner({
    size = 15,
    direction = "bottom-left",
    className = "",
    color = "var(--background)",
    ...restProps
}: CornerProps) {
    const transforms: Record<CornerDirection, string> = {
        "bottom-left": "",
        "bottom-right": "scale(-1, 1) translate(-15, 0)",
        "top-left": "scale(1, -1) translate(0, -15)",
        "top-right": "scale(-1, -1) translate(-15, -15)",
    };

    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 15 15"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={className}
            {...restProps}
        >
            <g transform={transforms[direction]}>
                <path
                    d="M15 15H0C8.28427 15 15 8.28427 15 0V15Z"
                    fill={color}
                />
            </g>
        </svg>
    );
}

function TitlebarTab({ tab }: { tab: TabRecord }) {
    const hasMoreTabs = useSelector(appStore, (state) => state.tabs.length > 1);
    const isActive = useSelector(
        appStore,
        (state) => state.activeTabId === tab.tabId
    );
    const { backend } = useAppServices();

    const close = (event: React.MouseEvent | React.KeyboardEvent) => {
        event.stopPropagation();
        event.preventDefault();
        void closeTabFully(tab.tabId, backend);
    };

    return (
        <TabsPrimitive.Tab
            className={cn(
                "relative flex shrink-0 cursor-pointer items-center justify-center gap-1 rounded-t-md pl-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-[color] duration-150 data-disabled:pointer-events-none data-disabled:opacity-64 data-active:h-7 data-active:rounded-t-lg data-active:bg-background data-active:text-foreground data-active:hover:text-foreground/84",
                "data-active:filter-[drop-shadow(0px_-1px_1px_oklab(from_rgb(0_0_0_/_0.1)_l_a_b_/_9%))]",
                "dark:data-active:filter-[drop-shadow(0px_-1px_1px_oklab(from_rgb(255_255_255_/_0.1)_l_a_b_/_12%))]",
                "not-data-active:mb-1 not-data-active:h-6 not-data-active:rounded-b-md not-data-active:transition-colors not-data-active:group-data-[dragging]:bg-accent not-data-active:group-data-[dragging]:text-foreground/64 hover:text-foreground/64 not-data-active:hover:bg-accent",
                hasMoreTabs ? "pr-0.5" : "pr-2.5"
            )}
            data-slot="tabs-tab"
            id={tab.tabId}
            value={tab.tabId}
            render={<span />}
        >
            {isActive && (
                <>
                    <Corner
                        size={14}
                        direction="bottom-left"
                        data-corner="bottom-left"
                        className="absolute bottom-0 -left-[calc(var(--spacing)*-3.5)-1px]"
                    />
                    <Corner
                        size={14}
                        direction="bottom-right"
                        data-corner="bottom-right"
                        className="absolute -right-[calc(var(--spacing)*-3.5)-1px] bottom-0"
                    />
                </>
            )}
            <AnimatedSize
                height={false}
                as="span"
                className={cn(
                    "max-w-60 truncate text-xs text-edge-text",
                    isActive && "mb-1"
                )}
            >
                {tab.titleBadge ? (
                    <TabTitleContext value={tab.tabId}>
                        <tab.titleBadge.component />
                    </TabTitleContext>
                ) : (
                    tab.title
                )}
            </AnimatedSize>
            <Button
                variant="destructive-ghost"
                size="icon-2xs"
                className={cn(isActive && "mb-1", !hasMoreTabs && "hidden")}
                data-dnd-no-drag
                onClick={close}
                onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ")
                        close(event);
                }}
                onPointerDown={(event) => event.stopPropagation()}
                onMouseDown={(event) => event.stopPropagation()}
                render={
                    <span
                        role="button"
                        tabIndex={-1}
                        aria-label={`Close ${tab.title}`}
                    >
                        <X />
                    </span>
                }
            />
        </TabsPrimitive.Tab>
    );
}

function TitlebarNewTab({
    onHoverChange,
}: {
    onHoverChange?: (hovered: boolean) => void;
}) {
    const NewTabContent = () => {
        return (
            <span>
                New Tab <ContextMenuShortcut shortcut="newTabShortcut" />
            </span>
        );
    };

    return (
        <TooltipTrigger
            handle={handle}
            payload={NewTabContent}
            render={
                <Button
                    size="icon-xs"
                    variant="ghost"
                    aria-label="New tab"
                    className="rounded-lg not-in-data-[slot=input-group]:[&_svg:not([class*='size-'])]:size-3"
                    onClick={() => {
                        openTab(createTabRecord({ title: DEFAULT_TAB_NAME }));
                    }}
                    onMouseEnter={
                        onHoverChange ? () => onHoverChange(true) : undefined
                    }
                    onMouseLeave={
                        onHoverChange ? () => onHoverChange(false) : undefined
                    }
                    render={
                        <span role="button">
                            <Plus />
                        </span>
                    }
                />
            }
        />
    );
}

const TitlebarTabContextMenu = memo(function TitlebarTabContextMenu({
    tab,
    index,
    onHoverChange,
}: {
    tab: TabRecord;
    index: number;
    onHoverChange?: (hovered: boolean) => void;
}) {
    const { backend } = useAppServices();
    const hasMoreTabs = useSelector(appStore, (state) => state.tabs.length > 1);
    const hasTabsToRight = useSelector(appStore, (state) => {
        return index !== -1 && index < state.tabs.length - 1;
    });

    return (
        <Dnd.Sortable
            className="group shrink-0"
            id={tab.tabId}
            index={index}
            type="tab"
        >
            <ContextMenu>
                <ContextMenuTrigger
                    onMouseEnter={
                        onHoverChange ? () => onHoverChange(true) : undefined
                    }
                    onMouseLeave={
                        onHoverChange ? () => onHoverChange(false) : undefined
                    }
                >
                    <TitlebarTab tab={tab} />
                </ContextMenuTrigger>
                <ContextMenuPopup>
                    <ContextMenuItem
                        onClick={() => void closeTabFully(tab.tabId, backend)}
                        disabled={!hasMoreTabs}
                    >
                        <X aria-hidden="true" />
                        Close
                        <ContextMenuShortcut shortcut="closeTabShortcut" />
                    </ContextMenuItem>
                    <ContextMenuItem
                        onClick={() =>
                            void closeOtherTabsFully(tab.tabId, backend)
                        }
                        disabled={!hasMoreTabs}
                    >
                        <ContextMenuItemSpacer />
                        Close Others
                    </ContextMenuItem>
                    <ContextMenuItem
                        onClick={() =>
                            void closeTabsToRightFully(tab.tabId, backend)
                        }
                        disabled={!hasTabsToRight}
                    >
                        <ContextMenuItemSpacer />
                        Close to the Right
                    </ContextMenuItem>
                    <ContextMenuSeparator />
                    <ContextMenuItem onClick={() => duplicateTab(tab)}>
                        <Copy aria-hidden="true" />
                        Duplicate
                    </ContextMenuItem>
                </ContextMenuPopup>
            </ContextMenu>
        </Dnd.Sortable>
    );
});
