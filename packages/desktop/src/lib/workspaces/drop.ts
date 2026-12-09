import type { RepoDrop, Workspace } from "./types";
import { UNFILED_FRAME_ID } from "./types";

function pathKey(path: string): string {
    return path.toLowerCase();
}

function withMembers(workspace: Workspace, repoPaths: string[]): Workspace {
    return { ...workspace, repoPaths };
}

function insertAt(
    paths: readonly string[],
    repoPath: string,
    index: number
): string[] {
    const key = pathKey(repoPath);
    const next = paths.filter((path) => pathKey(path) !== key);
    const clamped = Math.max(0, Math.min(index, next.length));
    next.splice(clamped, 0, repoPath);
    return next;
}

function withoutPath(paths: readonly string[], repoPath: string): string[] {
    const key = pathKey(repoPath);
    return paths.filter((path) => pathKey(path) !== key);
}

export function applyRepoDrop(
    workspaces: readonly Workspace[],
    drop: RepoDrop
): Workspace[] {
    const { repoPath, fromFrameId, toFrameId, copy } = drop;
    if (!repoPath || !fromFrameId || !toFrameId) return [...workspaces];

    if (toFrameId === UNFILED_FRAME_ID) {
        if (copy || fromFrameId === UNFILED_FRAME_ID) return [...workspaces];
        return workspaces.map((workspace) =>
            workspace.id === fromFrameId
                ? withMembers(
                      workspace,
                      withoutPath(workspace.repoPaths, repoPath)
                  )
                : workspace
        );
    }

    const target = workspaces.find((workspace) => workspace.id === toFrameId);
    if (!target) return [...workspaces];

    const source =
        fromFrameId === UNFILED_FRAME_ID
            ? null
            : workspaces.find((workspace) => workspace.id === fromFrameId);

    return workspaces.map((workspace) => {
        if (workspace.id === target.id) {
            return withMembers(
                workspace,
                insertAt(workspace.repoPaths, repoPath, drop.toIndex)
            );
        }
        if (!copy && source && workspace.id === source.id) {
            return withMembers(
                workspace,
                withoutPath(workspace.repoPaths, repoPath)
            );
        }
        return workspace;
    });
}
