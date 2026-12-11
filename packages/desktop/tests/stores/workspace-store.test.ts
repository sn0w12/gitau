import { beforeEach, describe, expect, it } from "vitest";

import type { SessionDocument } from "@/lib/backend/protocol";
import { UNFILED_FRAME_ID } from "@/lib/workspaces/types";
import { repositoryStore } from "@/stores/repository-store";
import {
    addRepoToWorkspace,
    createWorkspace,
    deleteWorkspace,
    dropRepo,
    hydrateWorkspaces,
    moveWorkspaceMember,
    nextWorkspaceName,
    removeRepoFromAllWorkspaces,
    removeRepoFromWorkspace,
    renameWorkspace,
    reorderWorkspace,
    resetWorkspaceStoreForTests,
    setActiveWorkspace,
    workspaceNameError,
    workspaceStore,
} from "@/stores/workspace-store";

function reset(): void {
    resetWorkspaceStoreForTests();
    repositoryStore.setState(() => ({ entries: new Map() }));
}

function workspacePaths(id: string): string[] {
    return (
        workspaceStore.state.workspaces.find((workspace) => workspace.id === id)
            ?.repoPaths ?? []
    );
}

describe("workspace store", () => {
    beforeEach(reset);

    it("creates, renames, and rejects duplicate names case-insensitively", () => {
        const first = createWorkspace("Client A");
        const second = createWorkspace("Client B");
        expect(first).toBeTruthy();
        expect(second).toBeTruthy();

        expect(renameWorkspace(second!, "client a")).toBe(false);
        expect(renameWorkspace(second!, "Client C")).toBe(true);
        expect(workspaceNameError("client a", second!)).toBe("duplicate");
        expect(workspaceNameError("   ")).toBe("empty");
        expect(workspaceStore.state.workspaces[1].name).toBe("Client C");
    });

    it("generates unique default names", () => {
        const first = createWorkspace();
        const second = createWorkspace();
        expect(first).toBeTruthy();
        expect(second).toBeTruthy();
        expect(nextWorkspaceName(workspaceStore.state.workspaces)).toBe(
            "New workspace 3"
        );
    });

    it("falls back to All when the active workspace is deleted", () => {
        const first = createWorkspace("A")!;
        const second = createWorkspace("B")!;
        setActiveWorkspace(second);
        expect(workspaceStore.state.activeWorkspaceId).toBe(second);

        expect(deleteWorkspace(second)).toEqual({
            removed: true,
            wasActive: true,
        });
        expect(workspaceStore.state.activeWorkspaceId).toBeNull();
        expect(workspaceStore.state.workspaces.map((w) => w.id)).toEqual([
            first,
        ]);
    });

    it("reorders workspaces and clamps the target index", () => {
        const first = createWorkspace("A")!;
        const second = createWorkspace("B")!;
        const third = createWorkspace("C")!;

        reorderWorkspace(third, 0);
        expect(workspaceStore.state.workspaces.map((w) => w.id)).toEqual([
            third,
            first,
            second,
        ]);
        reorderWorkspace(third, 99);
        expect(workspaceStore.state.workspaces.map((w) => w.id)).toEqual([
            first,
            second,
            third,
        ]);
    });

    it("adds and removes membership without duplicating paths", () => {
        const id = createWorkspace("A")!;
        addRepoToWorkspace(id, "/repo/a");
        addRepoToWorkspace(id, "/REPO/A");
        addRepoToWorkspace(id, "/repo/b");

        expect(workspacePaths(id)).toEqual(["/repo/a", "/repo/b"]);
        expect(removeRepoFromWorkspace(id, "/repo/a")).toEqual({ index: 0 });
        expect(workspacePaths(id)).toEqual(["/repo/b"]);
        expect(removeRepoFromWorkspace(id, "/repo/a")).toBeNull();
    });

    it("moves a repo between workspaces and copies with Shift", () => {
        const source = createWorkspace("A")!;
        const target = createWorkspace("B")!;
        addRepoToWorkspace(source, "/repo/a");
        addRepoToWorkspace(target, "/repo/b");

        dropRepo({
            repoPath: "/repo/a",
            fromFrameId: source,
            toFrameId: target,
            toIndex: 1,
            copy: false,
        });
        expect(workspacePaths(source)).toEqual([]);
        expect(workspacePaths(target)).toEqual(["/repo/b", "/repo/a"]);

        addRepoToWorkspace(source, "/repo/a");
        dropRepo({
            repoPath: "/repo/a",
            fromFrameId: source,
            toFrameId: target,
            toIndex: 0,
            copy: true,
        });
        expect(workspacePaths(source)).toEqual(["/repo/a"]);
        expect(workspacePaths(target)).toEqual(["/repo/a", "/repo/b"]);
    });

    it("drops a membership on Unfiled without touching other memberships", () => {
        const first = createWorkspace("A")!;
        const second = createWorkspace("B")!;
        addRepoToWorkspace(first, "/repo/a");
        addRepoToWorkspace(second, "/repo/a");

        dropRepo({
            repoPath: "/repo/a",
            fromFrameId: first,
            toFrameId: UNFILED_FRAME_ID,
            toIndex: 0,
            copy: false,
        });

        expect(workspacePaths(first)).toEqual([]);
        expect(workspacePaths(second)).toEqual(["/repo/a"]);
    });

    it("reorders only the unpinned subsequence and keeps pinned slots", () => {
        const id = createWorkspace("A")!;
        for (const path of ["/p1", "/a", "/b", "/p2", "/c"]) {
            addRepoToWorkspace(id, path);
        }

        moveWorkspaceMember(id, "/c", 0, ["/p1", "/p2"]);

        expect(workspacePaths(id)).toEqual(["/p1", "/c", "/a", "/p2", "/b"]);
    });

    it("removes a repo from every workspace", () => {
        const first = createWorkspace("A")!;
        const second = createWorkspace("B")!;
        addRepoToWorkspace(first, "/repo/a");
        addRepoToWorkspace(second, "/repo/a");
        addRepoToWorkspace(second, "/repo/b");

        removeRepoFromAllWorkspaces("/repo/a");

        expect(workspacePaths(first)).toEqual([]);
        expect(workspacePaths(second)).toEqual(["/repo/b"]);
    });

    it("hydrates valid workspaces and prunes unknown paths", () => {
        const session: SessionDocument = {
            version: 1,
            tabs: [],
            activeTabId: null,
            repositories: [
                { path: "/repo/a", addedAt: 1 },
                { path: "/repo/b", addedAt: 2 },
            ],
            workspaces: [
                {
                    id: "w1",
                    name: "Client A",
                    repoPaths: ["/repo/a", "/missing"],
                },
                { id: "w1", name: "Duplicate id", repoPaths: [] },
                { id: "w2", name: "client a", repoPaths: [] },
                { id: "w3", name: "Client B", repoPaths: ["/REPO/B"] },
            ],
            activeWorkspaceId: "w3",
        };

        hydrateWorkspaces(session);

        expect(workspaceStore.state.workspaces).toEqual([
            { id: "w1", name: "Client A", repoPaths: ["/repo/a"] },
            { id: "w3", name: "Client B", repoPaths: ["/repo/b"] },
        ]);
        expect(workspaceStore.state.activeWorkspaceId).toBe("w3");
    });

    it("clears an active id that no longer exists", () => {
        hydrateWorkspaces({
            version: 1,
            tabs: [],
            activeTabId: null,
            workspaces: [{ id: "w1", name: "A", repoPaths: [] }],
            activeWorkspaceId: "gone",
        });

        expect(workspaceStore.state.activeWorkspaceId).toBeNull();
    });
});
