import { toastManager } from "@/components/ui/toast";
import { addRepoToWorkspace } from "@/stores/workspace-store";

import type { Workspace } from "./types";

export function toastMembershipRemoved(
    workspace: Workspace,
    repoPath: string,
    index: number
): void {
    const id = toastManager.add({
        title: `Removed from ${workspace.name}`,
        type: "info",
        actionProps: {
            children: "Undo",
            onClick: () => {
                toastManager.close(id);
                addRepoToWorkspace(workspace.id, repoPath, index);
            },
        },
    });
}
