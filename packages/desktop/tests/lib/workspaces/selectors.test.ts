import { describe, expect, it } from "vitest";

import {
    selectRepoWorkspaceIds,
    selectUnfiledRepoEntries,
    selectVisibleRepoView,
    selectVisibleRepoPaths,
    selectWorkspaceMembers,
} from "@/lib/workspaces/selectors";
import type { RepositoryState } from "@/stores/repository-store";
import type { WorkspaceState } from "@/stores/workspace-store";

function repositoryState(paths: string[]): RepositoryState {
    return {
        entries: new Map(
            paths.map((path, index) => [path, { path, addedAt: index }])
        ),
    };
}

const repository = repositoryState(["/a", "/b", "/c", "/d"]);
const workspaceState: WorkspaceState = {
    workspaces: [
        { id: "w1", name: "One", repoPaths: ["/c", "/a", "/missing"] },
        { id: "w2", name: "Two", repoPaths: ["/b"] },
    ],
    activeWorkspaceId: null,
};

describe("workspace selectors", () => {
    it("keeps the flat pinned split under All", () => {
        const view = selectVisibleRepoView(repository, workspaceState, [
            "/b",
            "/c",
        ]);
        expect(view.pinned.map((entry) => entry.path)).toEqual(["/b", "/c"]);
        expect(view.unpinned.map((entry) => entry.path)).toEqual(["/a", "/d"]);
    });

    it("uses membership order inside a workspace", () => {
        const view = selectVisibleRepoView(
            repository,
            { ...workspaceState, activeWorkspaceId: "w1" },
            ["/b", "/c"]
        );
        expect(view.pinned.map((entry) => entry.path)).toEqual(["/c"]);
        expect(view.unpinned.map((entry) => entry.path)).toEqual(["/a"]);
    });

    it("drops stale membership paths", () => {
        expect(
            selectWorkspaceMembers(repository, workspaceState, "w1").map(
                (entry) => entry.path
            )
        ).toEqual(["/c", "/a"]);
    });

    it("lists repos in no workspace in insertion order", () => {
        expect(
            selectUnfiledRepoEntries(repository, workspaceState).map(
                (entry) => entry.path
            )
        ).toEqual(["/d"]);
    });

    it("reports membership ids for the context menu", () => {
        expect(selectRepoWorkspaceIds(workspaceState, "/A")).toEqual(
            new Set(["w1"])
        );
        expect(selectRepoWorkspaceIds(workspaceState, "/b")).toEqual(
            new Set(["w2"])
        );
        expect(selectRepoWorkspaceIds(workspaceState, "/d")).toEqual(new Set());
    });

    it("returns a visible path set only when a workspace is active", () => {
        expect(selectVisibleRepoPaths(workspaceState)).toBeNull();
        expect(
            selectVisibleRepoPaths({
                ...workspaceState,
                activeWorkspaceId: "w2",
            })
        ).toEqual(new Set(["/b"]));
    });
});
