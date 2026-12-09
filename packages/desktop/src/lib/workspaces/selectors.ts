import type {
    RepositoryEntry,
    RepositoryState,
} from "@/stores/repository-store";
import type { WorkspaceState } from "@/stores/workspace-store";

function pathKey(path: string): string {
    return path.toLowerCase();
}

function entryByPath(state: RepositoryState): Map<string, RepositoryEntry> {
    const entries = new Map<string, RepositoryEntry>();
    for (const entry of state.entries.values()) {
        const key = pathKey(entry.path);
        if (!entries.has(key)) entries.set(key, entry);
    }
    return entries;
}

export function selectWorkspaceMembers(
    repositoryState: RepositoryState,
    workspaceState: WorkspaceState,
    workspaceId: string
): RepositoryEntry[] {
    const workspace = workspaceState.workspaces.find(
        (entry) => entry.id === workspaceId
    );
    if (!workspace) return [];
    const entries = entryByPath(repositoryState);
    const members: RepositoryEntry[] = [];
    for (const path of workspace.repoPaths) {
        const entry = entries.get(pathKey(path));
        if (entry) members.push(entry);
    }
    return members;
}

export function selectUnfiledRepoEntries(
    repositoryState: RepositoryState,
    workspaceState: WorkspaceState
): RepositoryEntry[] {
    const memberPaths = new Set<string>();
    for (const workspace of workspaceState.workspaces) {
        for (const path of workspace.repoPaths) {
            memberPaths.add(pathKey(path));
        }
    }
    return [...repositoryState.entries.values()].filter(
        (entry) => !memberPaths.has(pathKey(entry.path))
    );
}

export function selectVisibleRepoView(
    repositoryState: RepositoryState,
    workspaceState: WorkspaceState,
    pinnedPaths: readonly string[]
): { pinned: RepositoryEntry[]; unpinned: RepositoryEntry[] } {
    const activeId = workspaceState.activeWorkspaceId;
    const workspace =
        activeId === null
            ? null
            : (workspaceState.workspaces.find(
                  (entry) => entry.id === activeId
              ) ?? null);

    let base: RepositoryEntry[];
    if (workspace) {
        base = selectWorkspaceMembers(
            repositoryState,
            workspaceState,
            workspace.id
        );
    } else {
        base = [...repositoryState.entries.values()];
    }

    if (pinnedPaths.length === 0) {
        return { pinned: [], unpinned: base };
    }

    const rank = new Map<string, number>();
    pinnedPaths.forEach((path, index) => {
        const key = pathKey(path);
        if (!rank.has(key)) rank.set(key, index);
    });
    const pinned = base
        .filter((entry) => rank.has(pathKey(entry.path)))
        .sort(
            (left, right) =>
                rank.get(pathKey(left.path))! -
                    rank.get(pathKey(right.path))! ||
                base.indexOf(left) - base.indexOf(right)
        );
    const pinnedSet = new Set(pinned.map((entry) => pathKey(entry.path)));
    const unpinned = base.filter(
        (entry) => !pinnedSet.has(pathKey(entry.path))
    );
    return { pinned, unpinned };
}

export function selectRepoWorkspaceIds(
    workspaceState: WorkspaceState,
    repoPath: string
): Set<string> {
    const key = pathKey(repoPath);
    const ids = new Set<string>();
    for (const workspace of workspaceState.workspaces) {
        if (workspace.repoPaths.some((path) => pathKey(path) === key)) {
            ids.add(workspace.id);
        }
    }
    return ids;
}

export function selectVisibleRepoPaths(
    workspaceState: WorkspaceState
): Set<string> | null {
    if (workspaceState.activeWorkspaceId === null) return null;
    const workspace = workspaceState.workspaces.find(
        (entry) => entry.id === workspaceState.activeWorkspaceId
    );
    if (!workspace) return null;
    return new Set(workspace.repoPaths.map(pathKey));
}
