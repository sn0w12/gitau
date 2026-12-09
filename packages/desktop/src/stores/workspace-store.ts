import { createStore } from "@tanstack/store";

import type { SessionDocument } from "@/lib/backend/protocol";
import { applyRepoDrop } from "@/lib/workspaces/drop";
import type {
    RepoDrop,
    Workspace,
    WorkspaceNameError,
} from "@/lib/workspaces/types";
import { repositoryStore } from "@/stores/repository-store";

export interface WorkspaceState {
    workspaces: Workspace[];
    activeWorkspaceId: string | null;
}

function createInitialState(): WorkspaceState {
    return { workspaces: [], activeWorkspaceId: null };
}

export const workspaceStore = createStore<WorkspaceState>(createInitialState());

export function resetWorkspaceStoreForTests(): void {
    workspaceStore.setState(() => createInitialState());
}

function createId(): string {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
        return crypto.randomUUID();
    }
    return `workspace-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 10)}`;
}

export function selectWorkspaceById(
    state: WorkspaceState,
    id: string | null | undefined
): Workspace | null {
    if (!id) return null;
    return state.workspaces.find((workspace) => workspace.id === id) ?? null;
}

export function selectActiveWorkspace(state: WorkspaceState): Workspace | null {
    return selectWorkspaceById(state, state.activeWorkspaceId);
}

export function workspaceNameErrorIn(
    workspaces: readonly Workspace[],
    name: string,
    exceptId?: string
): WorkspaceNameError | null {
    const trimmed = name.trim();
    if (!trimmed) return "empty";
    const lowered = trimmed.toLowerCase();
    const duplicate = workspaces.some(
        (workspace) =>
            workspace.id !== exceptId &&
            workspace.name.toLowerCase() === lowered
    );
    return duplicate ? "duplicate" : null;
}

export function workspaceNameError(
    name: string,
    exceptId?: string
): WorkspaceNameError | null {
    return workspaceNameErrorIn(
        workspaceStore.state.workspaces,
        name,
        exceptId
    );
}

export function nextWorkspaceName(workspaces: readonly Workspace[]): string {
    const taken = new Set(
        workspaces.map((workspace) => workspace.name.toLowerCase())
    );
    const base = "New workspace";
    if (!taken.has(base.toLowerCase())) return base;
    let index = 2;
    while (taken.has(`${base} ${index}`.toLowerCase())) index += 1;
    return `${base} ${index}`;
}

export function createWorkspace(name?: string): string | null {
    const state = workspaceStore.state;
    const candidate = (name ?? nextWorkspaceName(state.workspaces)).trim();
    if (workspaceNameErrorIn(state.workspaces, candidate)) return null;
    const id = createId();
    workspaceStore.setState((previous) => ({
        ...previous,
        workspaces: [
            ...previous.workspaces,
            { id, name: candidate, repoPaths: [] },
        ],
    }));
    return id;
}

export function renameWorkspace(id: string, name: string): boolean {
    const state = workspaceStore.state;
    const candidate = name.trim();
    if (workspaceNameErrorIn(state.workspaces, candidate, id)) return false;
    if (!state.workspaces.some((workspace) => workspace.id === id))
        return false;
    workspaceStore.setState((previous) => ({
        ...previous,
        workspaces: previous.workspaces.map((workspace) =>
            workspace.id === id ? { ...workspace, name: candidate } : workspace
        ),
    }));
    return true;
}

export function deleteWorkspace(id: string): {
    removed: boolean;
    wasActive: boolean;
} {
    const state = workspaceStore.state;
    if (!state.workspaces.some((workspace) => workspace.id === id)) {
        return { removed: false, wasActive: false };
    }
    workspaceStore.setState((previous) => ({
        workspaces: previous.workspaces.filter(
            (workspace) => workspace.id !== id
        ),
        activeWorkspaceId:
            previous.activeWorkspaceId === id
                ? null
                : previous.activeWorkspaceId,
    }));
    return { removed: true, wasActive: state.activeWorkspaceId === id };
}

export function reorderWorkspace(id: string, toIndex: number): void {
    workspaceStore.setState((previous) => {
        const from = previous.workspaces.findIndex(
            (workspace) => workspace.id === id
        );
        if (from === -1) return previous;
        const clamped = Math.max(
            0,
            Math.min(toIndex, previous.workspaces.length - 1)
        );
        if (clamped === from) return previous;
        const next = [...previous.workspaces];
        const [moved] = next.splice(from, 1);
        next.splice(clamped, 0, moved);
        return { ...previous, workspaces: next };
    });
}

export function setActiveWorkspace(id: string | null): void {
    workspaceStore.setState((previous) => {
        const next =
            id !== null &&
            previous.workspaces.some((workspace) => workspace.id === id)
                ? id
                : null;
        if (next === previous.activeWorkspaceId) return previous;
        return { ...previous, activeWorkspaceId: next };
    });
}

export function addRepoToWorkspace(
    id: string,
    repoPath: string,
    index?: number
): void {
    const key = repoPath.toLowerCase();
    workspaceStore.setState((previous) => ({
        ...previous,
        workspaces: previous.workspaces.map((workspace) => {
            if (workspace.id !== id) return workspace;
            if (
                workspace.repoPaths.some((path) => path.toLowerCase() === key)
            ) {
                return workspace;
            }
            const next = [...workspace.repoPaths];
            const at =
                index === undefined
                    ? next.length
                    : Math.max(0, Math.min(index, next.length));
            next.splice(at, 0, repoPath);
            return { ...workspace, repoPaths: next };
        }),
    }));
}

export function removeRepoFromWorkspace(
    id: string,
    repoPath: string
): { index: number } | null {
    const key = repoPath.toLowerCase();
    const workspace = selectWorkspaceById(workspaceStore.state, id);
    if (!workspace) return null;
    const index = workspace.repoPaths.findIndex(
        (path) => path.toLowerCase() === key
    );
    if (index === -1) return null;
    workspaceStore.setState((previous) => ({
        ...previous,
        workspaces: previous.workspaces.map((entry) =>
            entry.id === id
                ? {
                      ...entry,
                      repoPaths: entry.repoPaths.filter(
                          (path) => path.toLowerCase() !== key
                      ),
                  }
                : entry
        ),
    }));
    return { index };
}

export function moveWorkspaceMember(
    workspaceId: string,
    repoPath: string,
    toUnpinnedIndex: number,
    pinnedPaths: readonly string[]
): void {
    const workspace = selectWorkspaceById(workspaceStore.state, workspaceId);
    if (!workspace) return;
    const pinned = new Set(pinnedPaths.map((path) => path.toLowerCase()));
    const unpinned = workspace.repoPaths.filter(
        (path) => !pinned.has(path.toLowerCase())
    );
    const from = unpinned.findIndex(
        (path) => path.toLowerCase() === repoPath.toLowerCase()
    );
    if (
        from === -1 ||
        toUnpinnedIndex < 0 ||
        toUnpinnedIndex >= unpinned.length ||
        toUnpinnedIndex === from
    ) {
        return;
    }

    const reordered = [...unpinned];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(toUnpinnedIndex, 0, moved);

    const unpinnedSlots: number[] = [];
    workspace.repoPaths.forEach((path, index) => {
        if (!pinned.has(path.toLowerCase())) unpinnedSlots.push(index);
    });
    const next = [...workspace.repoPaths];
    unpinnedSlots.forEach((slot, index) => {
        next[slot] = reordered[index];
    });

    workspaceStore.setState((previous) => ({
        ...previous,
        workspaces: previous.workspaces.map((entry) =>
            entry.id === workspaceId ? { ...entry, repoPaths: next } : entry
        ),
    }));
}

export function dropRepo(drop: RepoDrop): void {
    workspaceStore.setState((previous) => ({
        ...previous,
        workspaces: applyRepoDrop(previous.workspaces, drop),
    }));
}

export function removeRepoFromAllWorkspaces(repoPath: string): void {
    const key = repoPath.toLowerCase();
    workspaceStore.setState((previous) => {
        let changed = false;
        const workspaces = previous.workspaces.map((workspace) => {
            if (
                !workspace.repoPaths.some((path) => path.toLowerCase() === key)
            ) {
                return workspace;
            }
            changed = true;
            return {
                ...workspace,
                repoPaths: workspace.repoPaths.filter(
                    (path) => path.toLowerCase() !== key
                ),
            };
        });
        return changed ? { ...previous, workspaces } : previous;
    });
}

function knownRepoPaths(session: SessionDocument): Map<string, string> {
    const known = new Map<string, string>();
    const remember = (path: string | undefined) => {
        if (!path) return;
        const key = path.toLowerCase();
        if (!known.has(key)) known.set(key, path);
    };
    for (const repo of session.repositories ?? []) remember(repo?.path);
    for (const tab of session.tabs ?? []) remember(tab?.repoPath);
    for (const entry of repositoryStore.state.entries.values()) {
        remember(entry.path);
    }
    return known;
}

function resolveMemberPaths(
    paths: unknown,
    known: Map<string, string>
): string[] {
    if (!Array.isArray(paths)) return [];
    const resolved: string[] = [];
    const seen = new Set<string>();
    for (const path of paths) {
        if (typeof path !== "string") continue;
        const key = path.toLowerCase();
        const canonical = known.get(key);
        if (!canonical || seen.has(key)) continue;
        seen.add(key);
        resolved.push(canonical);
    }
    return resolved;
}

function parseWorkspace(
    raw: unknown,
    known: Map<string, string>,
    seenIds: Set<string>,
    seenNames: Set<string>
): Workspace | null {
    if (
        !raw ||
        typeof raw !== "object" ||
        !("id" in raw) ||
        !("name" in raw) ||
        !("repoPaths" in raw)
    ) {
        return null;
    }
    const {
        id: rawId,
        name: rawName,
        repoPaths,
    } = raw as {
        id: unknown;
        name: unknown;
        repoPaths: unknown;
    };
    if (typeof rawId !== "string" || typeof rawName !== "string") {
        return null;
    }
    const id = rawId.trim();
    const name = rawName.trim();
    if (!id || !name || seenIds.has(id) || seenNames.has(name.toLowerCase())) {
        return null;
    }
    seenIds.add(id);
    seenNames.add(name.toLowerCase());
    return { id, name, repoPaths: resolveMemberPaths(repoPaths, known) };
}

/**
 * Restores workspace state from the session document. Membership paths are
 * resolved against the restored repositories, and duplicate ids or names are
 * dropped so the switcher and menu stay unambiguous.
 */
export function hydrateWorkspaces(session: SessionDocument): void {
    const known = knownRepoPaths(session);
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    const workspaces = (session.workspaces ?? [])
        .map((raw) => parseWorkspace(raw, known, seenIds, seenNames))
        .filter((workspace): workspace is Workspace => workspace !== null);

    const activeWorkspaceId =
        typeof session.activeWorkspaceId === "string" &&
        seenIds.has(session.activeWorkspaceId)
            ? session.activeWorkspaceId
            : null;

    workspaceStore.setState(() => ({ workspaces, activeWorkspaceId }));
}
