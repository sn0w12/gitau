// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ManageWorkspacesDialog } from "@/components/workspaces/manage-workspaces-dialog";
import { ConfirmProvider } from "@/contexts/confirm-context";
import { repositoryStore } from "@/stores/repository-store";
import {
    resetSettingsForTests,
    seedSettingsForTests,
} from "@/stores/settings-store";
import {
    createWorkspace,
    resetWorkspaceStoreForTests,
} from "@/stores/workspace-store";

if (typeof globalThis.ResizeObserver === "undefined") {
    (globalThis as Record<string, unknown>).ResizeObserver = class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
}

function renderDialog() {
    return render(
        <ConfirmProvider>
            <ManageWorkspacesDialog open onClose={() => {}} />
        </ConfirmProvider>
    );
}

describe("ManageWorkspacesDialog", () => {
    beforeEach(() => {
        resetSettingsForTests();
        seedSettingsForTests({ newRepoDestination: "current" });
        resetWorkspaceStoreForTests();
        repositoryStore.setState(() => ({ entries: new Map() }));
        createWorkspace("Client A");
    });

    afterEach(cleanup);

    it("renders the Unfiled frame and each workspace", () => {
        renderDialog();

        expect(screen.getByText("Workspaces")).toBeDefined();
        expect(screen.getByText("Unfiled")).toBeDefined();
        expect(screen.getAllByText("Client A").length).toBeGreaterThan(0);
    });

    it("creates a workspace inline", () => {
        renderDialog();

        fireEvent.click(screen.getByLabelText("New workspace"));
        const input = screen.getByLabelText(
            "Workspace name"
        ) as HTMLInputElement;
        expect(input.value).toBe("New workspace");

        fireEvent.change(input, { target: { value: "Client B" } });
        fireEvent.keyDown(input, { key: "Enter" });

        expect(screen.getByText("Client B")).toBeDefined();
    });

    it("rejects duplicate names and cancels editing on Escape", () => {
        renderDialog();

        fireEvent.click(screen.getByLabelText("New workspace"));
        const input = screen.getByLabelText("Workspace name");
        fireEvent.change(input, { target: { value: "client a" } });
        fireEvent.keyDown(input, { key: "Enter" });

        expect(input.getAttribute("aria-invalid")).toBe("true");

        fireEvent.keyDown(input, { key: "Escape" });
        expect(screen.queryByLabelText("Workspace name")).toBeNull();
    });
});
