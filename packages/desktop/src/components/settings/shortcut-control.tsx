import { useHotkeyRecorder } from "@tanstack/react-hotkeys";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Fragment } from "react";

import { AnimatedSize } from "@/components/ui/animated-size";
import { BlurCrossfade } from "@/components/ui/blur-crossfade";
import { Button } from "@/components/ui/button";
import {
    InsetInput,
    InsetInputAddition,
    InsetInputValue,
} from "@/components/ui/inset-input";
import { KbdGroup } from "@/components/ui/kbd";
import { Scritto } from "@/components/ui/scritto";
import { useSettingValue } from "@/hooks/settings/use-setting";
import { useHeldChord } from "@/hooks/use-held-chord";
import { displayToken, SHORTCUT_ICON_CLASS, splitChord } from "@/lib/shortcuts";
import { cn } from "@/lib/utils";

type Preview = { key: string; node: ReactNode };

function Chord({ chord }: { chord: string }) {
    const shortcutIcons = useSettingValue("shortcutIcons");
    const parts = splitChord(chord);

    if (parts.length === 0) return null;

    return (
        <KbdGroup className={cn("flex items-center", SHORTCUT_ICON_CLASS)}>
            {parts.map((part, index) => (
                <Fragment key={`${part}-${index}`}>
                    <span>{displayToken(part, shortcutIcons)}</span>
                </Fragment>
            ))}
        </KbdGroup>
    );
}

function Placeholder({ children }: { children: ReactNode }) {
    return (
        <span className="font-mono text-nowrap text-muted-foreground">
            {children}
        </span>
    );
}

function buildPreview(
    recording: boolean,
    heldChord: string,
    value: string
): Preview {
    if (recording) {
        if (heldChord) {
            return {
                key: `record:${heldChord}`,
                node: <Chord chord={heldChord} />,
            };
        }
        return {
            key: "record:none",
            node: <Placeholder>Press keys…</Placeholder>,
        };
    }
    if (value) {
        return { key: `value:${value}`, node: <Chord chord={value} /> };
    }
    return { key: "value:none", node: <Placeholder>Not set</Placeholder> };
}

/**
 * Shortcut editor backed by TanStack Hotkey's recorder: click edit, press a
 * chord, done. Backspace/Delete while recording clears the binding.
 */
export function ShortcutControl({
    value,
    onChange,
}: {
    value: string;
    onChange: (value: string) => void;
}) {
    const recorder = useHotkeyRecorder({
        // The physical-code default stores tokens such as "Mod+[KeyK]", but
        // the settings defaults and live preview use logical keys.
        recordBy: "key",
        onRecord: (hotkey) => {
            onChange(typeof hotkey === "string" ? hotkey.trim() : "");
        },
    });
    const heldChord = useHeldChord(recorder.isRecording);
    const preview = buildPreview(recorder.isRecording, heldChord, value);

    return (
        <InsetInput className="cursor-default">
            <InsetInputAddition align="inline-start" className="cursor-default">
                <Button
                    variant="ghost"
                    size="sm"
                    className="px-1"
                    onClick={() => {
                        if (recorder.isRecording) {
                            recorder.cancelRecording();
                            return;
                        }

                        recorder.startRecording();
                    }}
                >
                    <Scritto value={recorder.isRecording ? "Cancel" : "Edit"} />
                </Button>
            </InsetInputAddition>
            <InsetInputValue className="flex cursor-text items-center px-2">
                <AnimatedSize
                    as="span"
                    innerAs="span"
                    height={false}
                    className="inline-flex"
                >
                    <BlurCrossfade valueKey={preview.key}>
                        {preview.node}
                    </BlurCrossfade>
                </AnimatedSize>
            </InsetInputValue>
            <InsetInputAddition
                align="inline-end"
                className="-mr-2 cursor-default"
            >
                <Button
                    variant="destructive"
                    size="icon-sm"
                    aria-label="Clear shortcut"
                    onClick={() => onChange("")}
                    render={
                        <span role="button">
                            <X />
                        </span>
                    }
                />
            </InsetInputAddition>
        </InsetInput>
    );
}
