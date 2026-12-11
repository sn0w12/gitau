import { describe, expect, it } from "vitest";

import { applyRepoDrop } from "@/lib/workspaces/drop";
import type { Workspace } from "@/lib/workspaces/types";
import { UNFILED_FRAME_ID } from "@/lib/workspaces/types";

const workspaces: Workspace[] = [
    { id: "a", name: "A", repoPaths: ["/one", "/two"] },
    { id: "b", name: "B", repoPaths: ["/three"] },
];

describe("applyRepoDrop", () => {
    it("reorders within one workspace", () => {
        expect(
            applyRepoDrop(workspaces, {
                repoPath: "/one",
                fromFrameId: "a",
                toFrameId: "a",
                toIndex: 1,
                copy: false,
            })
        ).toEqual([
            { id: "a", name: "A", repoPaths: ["/two", "/one"] },
            workspaces[1],
        ]);
    });

    it("moves between workspaces and clamps the target index", () => {
        expect(
            applyRepoDrop(workspaces, {
                repoPath: "/one",
                fromFrameId: "a",
                toFrameId: "b",
                toIndex: 99,
                copy: false,
            })
        ).toEqual([
            { id: "a", name: "A", repoPaths: ["/two"] },
            { id: "b", name: "B", repoPaths: ["/three", "/one"] },
        ]);
    });

    it("copies without removing the source membership", () => {
        expect(
            applyRepoDrop(workspaces, {
                repoPath: "/one",
                fromFrameId: "a",
                toFrameId: "b",
                toIndex: 0,
                copy: true,
            })
        ).toEqual([
            workspaces[0],
            { id: "b", name: "B", repoPaths: ["/one", "/three"] },
        ]);
    });

    it("moves an unfiled repo into a workspace", () => {
        expect(
            applyRepoDrop(workspaces, {
                repoPath: "/new",
                fromFrameId: UNFILED_FRAME_ID,
                toFrameId: "b",
                toIndex: 1,
                copy: false,
            })
        ).toEqual([
            workspaces[0],
            { id: "b", name: "B", repoPaths: ["/three", "/new"] },
        ]);
    });

    it("removes only the source membership when dropped on Unfiled", () => {
        const both: Workspace[] = [
            { id: "a", name: "A", repoPaths: ["/one"] },
            { id: "b", name: "B", repoPaths: ["/one"] },
        ];
        expect(
            applyRepoDrop(both, {
                repoPath: "/one",
                fromFrameId: "a",
                toFrameId: UNFILED_FRAME_ID,
                toIndex: 0,
                copy: false,
            })
        ).toEqual([{ id: "a", name: "A", repoPaths: [] }, both[1]]);
    });

    it("ignores copy drops on Unfiled and drops from Unfiled", () => {
        expect(
            applyRepoDrop(workspaces, {
                repoPath: "/one",
                fromFrameId: "a",
                toFrameId: UNFILED_FRAME_ID,
                toIndex: 0,
                copy: true,
            })
        ).toEqual(workspaces);
        expect(
            applyRepoDrop(workspaces, {
                repoPath: "/new",
                fromFrameId: UNFILED_FRAME_ID,
                toFrameId: UNFILED_FRAME_ID,
                toIndex: 0,
                copy: false,
            })
        ).toEqual(workspaces);
    });

    it("does not duplicate a repo already in the target", () => {
        const both: Workspace[] = [
            { id: "a", name: "A", repoPaths: ["/one"] },
            { id: "b", name: "B", repoPaths: ["/one", "/two"] },
        ];
        expect(
            applyRepoDrop(both, {
                repoPath: "/one",
                fromFrameId: "a",
                toFrameId: "b",
                toIndex: 0,
                copy: true,
            })
        ).toEqual([
            both[0],
            { id: "b", name: "B", repoPaths: ["/one", "/two"] },
        ]);
    });
});
