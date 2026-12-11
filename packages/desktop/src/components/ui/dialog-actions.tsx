import type React from "react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { KeyboardShortcut } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";

export function DialogForm({
    onSubmit,
    children,
}: {
    onSubmit: () => void;
    children: React.ReactNode;
}): React.ReactElement {
    return (
        <Form
            className="contents"
            onSubmit={(event) => {
                event.preventDefault();
                onSubmit();
            }}
        >
            {children}
        </Form>
    );
}

/**
 * Standard footer actions. Without `onSubmit` the submit button relies on an
 * ancestor `DialogForm` for submission, so form dialogs can put it inside the
 * same form as their fields.
 */
export function DialogActions({
    cancelLabel = "Cancel",
    cancelDisabled,
    onCancel,
    showCancel = true,
    submitLabel,
    submitVariant = "info",
    submitDisabled,
    submitLoading,
    onSubmit,
}: {
    cancelLabel?: ReactNode;
    cancelDisabled?: boolean;
    onCancel?: () => void;
    showCancel?: boolean;
    submitLabel?: ReactNode;
    submitVariant?: "info" | "destructive";
    submitDisabled?: boolean;
    submitLoading?: boolean;
    onSubmit?: () => void;
}): React.ReactElement {
    const footer = (
        <DialogFooter>
            {showCancel ? (
                onCancel ? (
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={onCancel}
                        disabled={cancelDisabled}
                    >
                        {cancelLabel} <KeyboardShortcut shortcut="Escape" />
                    </Button>
                ) : (
                    <DialogClose render={<Button variant="secondary" />}>
                        {cancelLabel} <KeyboardShortcut shortcut="Escape" />
                    </DialogClose>
                )
            ) : null}
            {submitLabel ? (
                <Button
                    type="submit"
                    variant={submitVariant}
                    disabled={submitDisabled}
                    loading={submitLoading}
                    className="ms-auto"
                >
                    {submitLabel}{" "}
                    <KeyboardShortcut
                        shortcut="Enter"
                        keyClassName={cn(
                            "bg-dark/18",
                            submitVariant === "info"
                                ? "text-dark"
                                : "text-light"
                        )}
                    />
                </Button>
            ) : null}
        </DialogFooter>
    );

    return onSubmit ? (
        <DialogForm onSubmit={onSubmit}>{footer}</DialogForm>
    ) : (
        footer
    );
}
