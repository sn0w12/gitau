import { getEntryByPath } from "@/stores/repository-store";
import { getSetting, setSetting } from "@/stores/settings-store";
import { addRepoToWorkspace, workspaceStore } from "@/stores/workspace-store";

export function resolveNewRepoWorkspaceId(): string | null {
    const value = getSetting("newRepoDestination");
    const state = workspaceStore.state;
    if (value === "unfiled") return null;
    if (value === "current") return state.activeWorkspaceId;
    const match = state.workspaces.find((workspace) => workspace.id === value);
    return match?.id ?? state.activeWorkspaceId;
}

export function fileNewRepository(path: string): void {
    const entry = getEntryByPath(path);
    if (!entry) return;
    const workspaceId = resolveNewRepoWorkspaceId();
    if (!workspaceId) return;
    addRepoToWorkspace(workspaceId, entry.path);
}

export function normalizeNewRepoDestination(): void {
    const value = getSetting("newRepoDestination");
    if (value === "current" || value === "unfiled") return;
    if (
        !workspaceStore.state.workspaces.some(
            (workspace) => workspace.id === value
        )
    ) {
        setSetting("newRepoDestination", "current");
    }
}
