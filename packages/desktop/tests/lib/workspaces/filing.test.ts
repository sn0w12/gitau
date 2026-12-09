import { beforeEach, describe, expect, it } from "vitest";

import {
    fileNewRepository,
    normalizeNewRepoDestination,
    resolveNewRepoWorkspaceId,
} from "@/lib/workspaces/filing";
import { repositoryStore } from "@/stores/repository-store";
import {
    getSetting,
    resetSettingsForTests,
    seedSettingsForTests,
    setSetting,
} from "@/stores/settings-store";
import {
    createWorkspace,
    resetWorkspaceStoreForTests,
    setActiveWorkspace,
    workspaceStore,
} from "@/stores/workspace-store";

function reset(): void {
    resetSettingsForTests();
    resetWorkspaceStoreForTests();
    repositoryStore.setState(() => ({
        entries: new Map([
            ["/repo/a", { path: "/repo/a", addedAt: 1 }],
            ["/repo/b", { path: "/repo/b", addedAt: 2 }],
        ]),
    }));
    seedSettingsForTests({ newRepoDestination: "current" });
}

function pathsFor(id: string): string[] {
    return (
        workspaceStore.state.workspaces.find((workspace) => workspace.id === id)
            ?.repoPaths ?? []
    );
}

describe("new repository filing", () => {
    beforeEach(reset);

    it("uses the active workspace for the current destination", () => {
        const id = createWorkspace("A")!;
        setActiveWorkspace(id);
        expect(resolveNewRepoWorkspaceId()).toBe(id);

        setActiveWorkspace(null);
        expect(resolveNewRepoWorkspaceId()).toBeNull();
    });

    it("stays unfiled when the destination is unfiled", () => {
        const id = createWorkspace("A")!;
        setActiveWorkspace(id);
        setSetting("newRepoDestination", "unfiled");
        expect(resolveNewRepoWorkspaceId()).toBeNull();
    });

    it("resolves a specific workspace and falls back to current", () => {
        const first = createWorkspace("A")!;
        const second = createWorkspace("B")!;
        setActiveWorkspace(second);
        setSetting("newRepoDestination", first);
        expect(resolveNewRepoWorkspaceId()).toBe(first);

        setSetting("newRepoDestination", "gone");
        expect(resolveNewRepoWorkspaceId()).toBe(second);
    });

    it("files a new repository into the resolved workspace", () => {
        const id = createWorkspace("A")!;
        setActiveWorkspace(id);
        fileNewRepository("/repo/a");
        fileNewRepository("/REPO/A");
        expect(pathsFor(id)).toEqual(["/repo/a"]);
    });

    it("resets a destination that points at a deleted workspace", () => {
        setSetting("newRepoDestination", "gone");
        normalizeNewRepoDestination();
        expect(getSetting("newRepoDestination")).toBe("current");
    });
});
