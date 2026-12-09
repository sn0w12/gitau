"use client";

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { ChevronsUpDownIcon, XIcon } from "lucide-react";
import * as React from "react";

import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

export const ComboboxContext: React.Context<{
    chipsRef: React.RefObject<Element | null> | null;
    multiple: boolean;
}> = React.createContext<{
    chipsRef: React.RefObject<Element | null> | null;
    multiple: boolean;
}>({
    chipsRef: null,
    multiple: false,
});

export function Combobox<
    Value,
    Multiple extends boolean | undefined = false,
    Item = Value,
>(
    props: ComboboxPrimitive.Root.Props<Value, Multiple, Item>
): React.ReactElement {
    const chipsRef = React.useRef<Element | null>(null);
    return (
        <ComboboxContext.Provider
            value={{ chipsRef, multiple: !!props.multiple }}
        >
            <ComboboxPrimitive.Root {...props} />
        </ComboboxContext.Provider>
    );
}

export function ComboboxChipsInput({
    className,
    size,
    ...props
}: Omit<ComboboxPrimitive.Input.Props, "size"> & {
    size?: "sm" | "default" | "lg" | number;
    ref?: React.Ref<HTMLInputElement>;
}): React.ReactElement {
    const sizeValue = (size ?? "default") as "sm" | "default" | "lg" | number;

    return (
        <ComboboxPrimitive.Input
            className={cn(
                "min-w-12 flex-1 text-sm text-foreground outline-none [[data-slot=combobox-chip]+&]:ps-0.5",
                sizeValue === "sm" ? "ps-1.5" : "ps-2",
                className
            )}
            data-size={typeof sizeValue === "string" ? sizeValue : undefined}
            data-slot="combobox-chips-input"
            size={typeof sizeValue === "number" ? sizeValue : undefined}
            {...props}
        />
    );
}

export function ComboboxInput({
    className,
    showTrigger = true,
    showClear = false,
    startAddon,
    size,
    triggerProps,
    clearProps,
    ...props
}: Omit<ComboboxPrimitive.Input.Props, "size"> & {
    showTrigger?: boolean;
    showClear?: boolean;
    startAddon?: React.ReactNode;
    size?: "sm" | "default" | "lg" | number;
    ref?: React.Ref<HTMLInputElement>;
    triggerProps?: ComboboxPrimitive.Trigger.Props;
    clearProps?: ComboboxPrimitive.Clear.Props;
}): React.ReactElement {
    const sizeValue = (size ?? "default") as "sm" | "default" | "lg" | number;

    return (
        <ComboboxPrimitive.InputGroup
            className="relative w-full text-foreground not-has-[>*.w-full]:w-fit has-disabled:opacity-64"
            data-slot="combobox-input-group"
        >
            {startAddon && (
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 start-px z-10 flex items-center ps-[calc(--spacing(3)-1px)] opacity-80 has-[+[data-size=sm]]:ps-[calc(--spacing(2.5)-1px)] [&_svg]:-mx-0.5 [&_svg:not([class*='size-'])]:size-4"
                    data-slot="combobox-start-addon"
                >
                    {startAddon}
                </div>
            )}
            <ComboboxPrimitive.Input
                className={cn(
                    startAddon &&
                        "*:data-[slot=combobox-input]:ps-[calc(--spacing(8)-1px)] data-[size=sm]:*:data-[slot=combobox-input]:ps-[calc(--spacing(7)-1px)]",
                    sizeValue === "sm"
                        ? "has-[+[data-slot=combobox-trigger],+[data-slot=combobox-clear]]:*:data-[slot=combobox-input]:pe-6.5"
                        : "has-[+[data-slot=combobox-trigger],+[data-slot=combobox-clear]]:*:data-[slot=combobox-input]:pe-7",
                    className
                )}
                data-slot="combobox-input"
                render={
                    <Input
                        className="has-disabled:opacity-100"
                        nativeInput
                        size={sizeValue}
                    />
                }
                {...props}
            />
            {showTrigger && (
                <ComboboxTrigger
                    className={cn(
                        "absolute top-1/2 inline-flex size-7 shrink-0 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md border border-transparent opacity-80 transition-opacity outline-none hover:opacity-100 has-[+[data-slot=combobox-clear]]:hidden pointer-coarse:after:absolute pointer-coarse:after:min-h-11 pointer-coarse:after:min-w-11 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
                        sizeValue === "sm" ? "end-0" : "end-0.5"
                    )}
                    {...triggerProps}
                >
                    <ComboboxPrimitive.Icon data-slot="combobox-icon">
                        <ChevronsUpDownIcon />
                    </ComboboxPrimitive.Icon>
                </ComboboxTrigger>
            )}
            {showClear && (
                <ComboboxClear
                    className={cn(
                        "absolute top-1/2 inline-flex size-7 shrink-0 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md border border-transparent opacity-80 transition-opacity outline-none hover:opacity-100 has-[+[data-slot=combobox-clear]]:hidden pointer-coarse:after:absolute pointer-coarse:after:min-h-11 pointer-coarse:after:min-w-11 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
                        sizeValue === "sm" ? "end-0" : "end-0.5"
                    )}
                    {...clearProps}
                >
                    <XIcon />
                </ComboboxClear>
            )}
        </ComboboxPrimitive.InputGroup>
    );
}

export function ComboboxTrigger({
    className,
    children,
    ...props
}: ComboboxPrimitive.Trigger.Props): React.ReactElement {
    return (
        <ComboboxPrimitive.Trigger
            className={className}
            data-slot="combobox-trigger"
            {...props}
        >
            {children}
        </ComboboxPrimitive.Trigger>
    );
}

export function ComboboxPopup({
    className,
    children,
    side = "bottom",
    sideOffset = 4,
    alignOffset,
    align = "start",
    anchor: anchorProp,
    portalProps,
    ...props
}: ComboboxPrimitive.Popup.Props & {
    align?: ComboboxPrimitive.Positioner.Props["align"];
    sideOffset?: ComboboxPrimitive.Positioner.Props["sideOffset"];
    alignOffset?: ComboboxPrimitive.Positioner.Props["alignOffset"];
    side?: ComboboxPrimitive.Positioner.Props["side"];
    anchor?: ComboboxPrimitive.Positioner.Props["anchor"];
    portalProps?: ComboboxPrimitive.Portal.Props;
}): React.ReactElement {
    const { chipsRef } = React.useContext(ComboboxContext);
    const anchor = anchorProp ?? chipsRef;

    return (
        <ComboboxPrimitive.Portal {...portalProps}>
            <ComboboxPrimitive.Positioner
                align={align}
                alignOffset={alignOffset}
                anchor={anchor}
                className="z-50 select-none"
                data-slot="combobox-positioner"
                side={side}
                sideOffset={sideOffset}
            >
                <span
                    className={cn(
                        "relative flex max-h-full max-w-(--available-width) min-w-(--anchor-width) origin-(--transform-origin) rounded-lg border bg-popover shadow-lg/5 transition-[scale,opacity] not-dark:bg-clip-padding before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-lg)-1px)] before:shadow-[0_1px_--theme(--color-black/4%)] dark:before:shadow-[0_-1px_--theme(--color-white/6%)]",
                        className
                    )}
                >
                    <ComboboxPrimitive.Popup
                        className="flex max-h-[min(var(--available-height),23rem)] flex-1 flex-col text-foreground"
                        data-slot="combobox-popup"
                        {...props}
                    >
                        {children}
                    </ComboboxPrimitive.Popup>
                </span>
            </ComboboxPrimitive.Positioner>
        </ComboboxPrimitive.Portal>
    );
}

export function ComboboxItem({
    className,
    children,
    ...props
}: ComboboxPrimitive.Item.Props): React.ReactElement {
    return (
        <ComboboxPrimitive.Item
            className={cn(
                "grid min-h-7 cursor-default grid-cols-[1rem_minmax(0,1fr)] items-center gap-2 rounded-sm py-1 ps-2 pe-4 text-sm outline-none in-data-[side=none]:min-w-[calc(var(--anchor-width)+1.25rem)] data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-64 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
                className
            )}
            data-slot="combobox-item"
            {...props}
        >
            <ComboboxPrimitive.ItemIndicator className="col-start-1">
                <svg
                    aria-hidden="true"
                    fill="none"
                    height="24"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                    width="24"
                    xmlns="http://www.w3.org/2000/svg"
                >
                    <path d="M5.252 12.7 10.2 18.63 18.748 5.37" />
                </svg>
            </ComboboxPrimitive.ItemIndicator>
            <div className="col-start-2 min-w-0 wrap-anywhere">{children}</div>
        </ComboboxPrimitive.Item>
    );
}

export function ComboboxSeparator({
    className,
    ...props
}: ComboboxPrimitive.Separator.Props): React.ReactElement {
    return (
        <ComboboxPrimitive.Separator
            className={cn("mx-2 my-1 h-px bg-border last:hidden", className)}
            data-slot="combobox-separator"
            {...props}
        />
    );
}

export function ComboboxGroup({
    className,
    ...props
}: ComboboxPrimitive.Group.Props): React.ReactElement {
    return (
        <ComboboxPrimitive.Group
            className={cn("[[role=group]+&]:mt-1.5", className)}
            data-slot="combobox-group"
            {...props}
        />
    );
}

export function ComboboxGroupLabel({
    className,
    ...props
}: ComboboxPrimitive.GroupLabel.Props): React.ReactElement {
    return (
        <ComboboxPrimitive.GroupLabel
            className={cn(
                "px-2 py-1.5 text-xs font-medium text-muted-foreground",
                className
            )}
            data-slot="combobox-group-label"
            {...props}
        />
    );
}

export function ComboboxEmpty({
    className,
    ...props
}: ComboboxPrimitive.Empty.Props): React.ReactElement {
    return (
        <ComboboxPrimitive.Empty
            className={cn(
                "text-center text-sm text-muted-foreground not-empty:p-2",
                className
            )}
            data-slot="combobox-empty"
            {...props}
        />
    );
}

export function ComboboxRow({
    className,
    ...props
}: ComboboxPrimitive.Row.Props): React.ReactElement {
    return (
        <ComboboxPrimitive.Row
            className={className}
            data-slot="combobox-row"
            {...props}
        />
    );
}

export const ComboboxValue: typeof ComboboxPrimitive.Value =
    ComboboxPrimitive.Value;

export function ComboboxList({
    className,
    ...props
}: ComboboxPrimitive.List.Props): React.ReactElement {
    return (
        <ScrollArea overscrollContain scrollbarGutter scrollFade>
            <ComboboxPrimitive.List
                className={cn(
                    "not-empty:scroll-py-1 not-empty:px-1 not-empty:py-1 in-data-has-overflow-y:pe-3",
                    className
                )}
                data-slot="combobox-list"
                {...props}
            />
        </ScrollArea>
    );
}

export interface ComboboxVirtualizer {
    readonly count: number;
    scrollToIndex: (
        index: number,
        options?: { align?: "start" | "end" }
    ) => void;
}

const VIRTUALIZE_FROM = 100;
const FALLBACK_VIEWPORT_HEIGHT = 368;

function useVirtualRows(
    count: number,
    itemSize: number,
    overscan: number,
    viewportRef: React.RefObject<HTMLDivElement | null>,
    resetKey: unknown
): {
    rows: { index: number; start: number }[];
    totalSize: number;
    scrollToIndex: ComboboxVirtualizer["scrollToIndex"];
} {
    const [scrollTop, setScrollTop] = React.useState(0);
    const [viewportHeight, setViewportHeight] = React.useState(
        FALLBACK_VIEWPORT_HEIGHT
    );
    const previousResetKey = React.useRef(resetKey);

    React.useEffect(() => {
        if (previousResetKey.current === resetKey) return;
        previousResetKey.current = resetKey;
        setScrollTop(0);
        const element = viewportRef.current;
        if (element) element.scrollTop = 0;
    }, [resetKey, viewportRef]);

    React.useEffect(() => {
        const element = viewportRef.current;
        if (!element) return;
        const measure = () => {
            setScrollTop(element.scrollTop);
            setViewportHeight(element.clientHeight || FALLBACK_VIEWPORT_HEIGHT);
        };
        measure();
        element.addEventListener("scroll", measure, { passive: true });
        const observer =
            typeof ResizeObserver === "undefined"
                ? null
                : new ResizeObserver(measure);
        observer?.observe(element);
        return () => {
            element.removeEventListener("scroll", measure);
            observer?.disconnect();
        };
    }, [viewportRef]);

    const first = Math.min(
        count,
        Math.max(0, Math.floor(scrollTop / itemSize) - overscan)
    );
    const visible = Math.ceil(viewportHeight / itemSize);
    const last = Math.min(count, first + visible + overscan * 2);
    const rows: { index: number; start: number }[] = [];
    for (let index = first; index < last; index += 1) {
        rows.push({ index, start: index * itemSize });
    }

    const scrollToIndex = React.useCallback<
        ComboboxVirtualizer["scrollToIndex"]
    >(
        (index, options) => {
            const element = viewportRef.current;
            if (!element) return;
            const height = element.clientHeight || FALLBACK_VIEWPORT_HEIGHT;
            element.scrollTop =
                options?.align === "start"
                    ? index * itemSize
                    : Math.max(0, (index + 1) * itemSize - height);
            setScrollTop(element.scrollTop);
        },
        [itemSize, viewportRef]
    );

    return { rows, totalSize: count * itemSize, scrollToIndex };
}

/**
 * List for `items`-prop comboboxes with thousands of entries. Pair with
 * `virtualized` on the root. Short lists render every row; long ones mount
 * only the rows in view, so opening the popup does not pay for every entry.
 */
export function ComboboxVirtualList<T>({
    virtualizerRef,
    estimateSize,
    overscan = 8,
    renderItem,
}: {
    virtualizerRef?: React.Ref<ComboboxVirtualizer>;
    estimateSize: number;
    overscan?: number;
    renderItem: (item: T, index: number) => React.ReactNode;
}): React.ReactElement {
    const items = ComboboxPrimitive.useFilteredItems<T>();
    const viewportRef = React.useRef<HTMLDivElement | null>(null);
    const virtualize = items.length > VIRTUALIZE_FROM;
    const { rows, totalSize, scrollToIndex } = useVirtualRows(
        items.length,
        estimateSize,
        overscan,
        viewportRef,
        items
    );

    React.useImperativeHandle(
        virtualizerRef,
        () => ({ count: items.length, scrollToIndex }),
        [items.length, scrollToIndex]
    );

    return (
        <ScrollArea
            overscrollContain
            scrollbarGutter
            scrollFade
            viewportRef={viewportRef}
        >
            <ComboboxPrimitive.List
                className="not-empty:scroll-py-1 not-empty:px-1 not-empty:py-1 in-data-has-overflow-y:pe-3"
                data-slot="combobox-list"
            >
                {virtualize ? (
                    <div
                        role="presentation"
                        className="relative w-full"
                        style={{ height: totalSize }}
                    >
                        {rows.map(({ index, start }) => {
                            const item = items[index];
                            if (item === undefined) return null;
                            return (
                                <ComboboxItem
                                    key={index}
                                    aria-posinset={index + 1}
                                    aria-setsize={items.length}
                                    index={index}
                                    value={item}
                                    style={{
                                        position: "absolute",
                                        top: 0,
                                        left: 0,
                                        width: "100%",
                                        height: estimateSize,
                                        transform: `translateY(${start}px)`,
                                    }}
                                >
                                    {renderItem(item, index)}
                                </ComboboxItem>
                            );
                        })}
                    </div>
                ) : (
                    items.map((item, index) => (
                        <ComboboxItem
                            key={index}
                            aria-posinset={index + 1}
                            aria-setsize={items.length}
                            index={index}
                            value={item}
                        >
                            {renderItem(item, index)}
                        </ComboboxItem>
                    ))
                )}
            </ComboboxPrimitive.List>
        </ScrollArea>
    );
}

export function ComboboxClear({
    className,
    ...props
}: ComboboxPrimitive.Clear.Props): React.ReactElement {
    return (
        <ComboboxPrimitive.Clear
            className={className}
            data-slot="combobox-clear"
            {...props}
        />
    );
}

export function ComboboxStatus({
    className,
    ...props
}: ComboboxPrimitive.Status.Props): React.ReactElement {
    return (
        <ComboboxPrimitive.Status
            className={cn(
                "px-3 py-2 text-xs font-medium text-muted-foreground empty:m-0 empty:p-0",
                className
            )}
            data-slot="combobox-status"
            {...props}
        />
    );
}

export const ComboboxCollection: typeof ComboboxPrimitive.Collection =
    ComboboxPrimitive.Collection;

export function ComboboxChips({
    className,
    children,
    startAddon,
    ...props
}: ComboboxPrimitive.Chips.Props & {
    startAddon?: React.ReactNode;
}): React.ReactElement {
    const { chipsRef } = React.useContext(ComboboxContext);

    return (
        <ComboboxPrimitive.Chips
            className={cn(
                "relative inline-flex min-h-8 w-full flex-wrap gap-1 rounded-lg border border-input bg-background p-[calc(--spacing(1)-1px)] text-sm shadow-xs/5 ring-ring/24 transition-shadow outline-none *:min-h-6 not-dark:bg-clip-padding before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-lg)-1px)] not-has-disabled:not-focus-within:not-aria-invalid:before:shadow-[0_1px_--theme(--color-black/4%)] focus-within:border-ring focus-within:ring-[3px] has-disabled:pointer-events-none has-disabled:opacity-64 has-aria-invalid:border-destructive/36 focus-within:has-aria-invalid:border-destructive/64 focus-within:has-aria-invalid:ring-destructive/16 has-data-[size=lg]:min-h-9 has-data-[size=lg]:*:min-h-7 has-data-[size=sm]:min-h-7 has-data-[size=sm]:*:min-h-5 has-[:disabled,:focus-within,[aria-invalid]]:shadow-none dark:not-has-disabled:bg-input/32 dark:not-has-disabled:not-focus-within:not-aria-invalid:before:shadow-[0_-1px_--theme(--color-white/6%)] dark:has-aria-invalid:ring-destructive/24",
                className
            )}
            data-slot="combobox-chips"
            ref={chipsRef as React.Ref<HTMLDivElement> | null}
            {...props}
        >
            {startAddon && (
                <div
                    aria-hidden="true"
                    className="flex shrink-0 items-center ps-2 opacity-80 has-[+[data-slot=combobox-chip]]:pe-2 has-[~[data-size=sm]]:ps-1.5 has-[~[data-size=sm]]:has-[+[data-slot=combobox-chip]]:pe-1.5 [&_svg]:pointer-events-none [&_svg]:-ms-0.5 [&_svg]:-me-1.5 [&_svg:not([class*='size-'])]:size-4"
                    data-slot="combobox-start-addon"
                >
                    {startAddon}
                </div>
            )}
            {children}
        </ComboboxPrimitive.Chips>
    );
}

export function ComboboxChip({
    children,
    removeProps,
    ...props
}: ComboboxPrimitive.Chip.Props & {
    removeProps?: ComboboxPrimitive.ChipRemove.Props;
}): React.ReactElement {
    return (
        <ComboboxPrimitive.Chip
            className="flex items-center rounded-[calc(var(--radius-md)-1px)] bg-accent ps-2 text-xs/(--text-xs--line-height) font-medium text-accent-foreground outline-none [&_svg:not([class*='size-'])]:size-3.5"
            data-slot="combobox-chip"
            {...props}
        >
            {children}
            <ComboboxChipRemove {...removeProps} />
        </ComboboxPrimitive.Chip>
    );
}

export function ComboboxChipRemove(
    props: ComboboxPrimitive.ChipRemove.Props
): React.ReactElement {
    return (
        <ComboboxPrimitive.ChipRemove
            className="h-full shrink-0 cursor-pointer px-1.5 opacity-80 hover:opacity-100 [&_svg:not([class*='size-'])]:size-3.5"
            data-slot="combobox-chip-remove"
            {...props}
        >
            <XIcon />
        </ComboboxPrimitive.ChipRemove>
    );
}

export const createComboboxItems: typeof ComboboxPrimitive.createItems =
    ComboboxPrimitive.createItems;

export const useComboboxFilter: typeof ComboboxPrimitive.useFilter =
    ComboboxPrimitive.useFilter;

export { ComboboxPrimitive };
