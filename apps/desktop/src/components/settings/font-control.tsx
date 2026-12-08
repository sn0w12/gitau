import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";

import {
    Combobox,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxPopup,
    ComboboxVirtualList,
    type ComboboxVirtualizer,
} from "@/components/ui/combobox";
import { useAppServices } from "@/contexts/services-context";
import { systemFontsQuery } from "@/lib/backend/queries/font-queries";
import { fontChoices, fontFamilyStack } from "@/lib/fonts";

export function FontControl({
    value,
    fallback,
    onChange,
}: {
    value: string;
    fallback: string;
    onChange: (value: string) => void;
}) {
    const { backend } = useAppServices();
    const [open, setOpen] = useState(false);
    const [preview, setPreview] = useState(false);
    const { data: systemFonts } = useQuery({
        ...systemFontsQuery({ backend }),
        enabled: open,
    });
    const families = useMemo(
        () => fontChoices(systemFonts ?? [], value),
        [systemFonts, value]
    );
    const virtualizerRef = useRef<ComboboxVirtualizer | null>(null);

    return (
        <Combobox
            items={open ? families : undefined}
            value={value}
            open={open}
            onOpenChange={(nextOpen) => setOpen(nextOpen)}
            virtualized
            onItemHighlighted={(item, { reason, index }) => {
                const virtualizer = virtualizerRef.current;
                if (item === undefined || !virtualizer) return;
                const isEnd = index === virtualizer.count - 1;
                if (
                    reason === "none" ||
                    (reason === "keyboard" && (index === 0 || isEnd))
                ) {
                    queueMicrotask(() => {
                        virtualizer.scrollToIndex(index, {
                            align: isEnd ? "start" : "end",
                        });
                    });
                }
            }}
            onValueChange={(next) => {
                if (typeof next === "string") onChange(next);
            }}
        >
            <ComboboxInput
                aria-label="Font family"
                className="w-56"
                placeholder="Search fonts..."
                onFocus={() => setPreview(true)}
                onPointerEnter={() => setPreview(true)}
                showTrigger
                style={{
                    fontFamily: preview
                        ? fontFamilyStack(value, fallback)
                        : undefined,
                }}
                triggerProps={{ "aria-label": "Open font list" }}
            />
            <ComboboxPopup className="w-72">
                <ComboboxEmpty>No fonts found.</ComboboxEmpty>
                <ComboboxVirtualList
                    virtualizerRef={virtualizerRef}
                    estimateSize={28}
                    renderItem={(family: string) => (
                        <span
                            className="block truncate"
                            style={{
                                fontFamily: fontFamilyStack(family, fallback),
                            }}
                        >
                            {family}
                        </span>
                    )}
                />
            </ComboboxPopup>
        </Combobox>
    );
}
