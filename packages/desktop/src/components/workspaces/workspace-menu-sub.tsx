import { useSelector } from "@tanstack/react-store";
import { Layers, Settings2 } from "lucide-react";

import {
    MenuItem,
    MenuRadioGroup,
    MenuRadioItem,
    MenuSeparator,
    MenuSub,
    MenuSubPopup,
    MenuSubTrigger,
} from "@/components/ui/menu";
import { useWorkspacesDialog } from "@/contexts/workspaces-dialog-context";
import {
    selectActiveWorkspace,
    setActiveWorkspace,
    workspaceStore,
} from "@/stores/workspace-store";

export function WorkspaceMenuSub() {
    const { openManageWorkspaces } = useWorkspacesDialog();
    const workspaces = useSelector(workspaceStore, (state) => state.workspaces);
    const activeId = useSelector(
        workspaceStore,
        (state) => state.activeWorkspaceId
    );
    const active = useSelector(workspaceStore, selectActiveWorkspace);

    return (
        <MenuSub>
            <MenuSubTrigger>
                <Layers />
                Workspaces
                {active ? (
                    <span className="max-w-32 min-w-0 truncate text-muted-foreground">
                        {active.name}
                    </span>
                ) : null}
            </MenuSubTrigger>
            <MenuSubPopup className="min-w-48">
                <MenuRadioGroup value={activeId ?? "all"}>
                    <MenuRadioItem
                        onClick={() => setActiveWorkspace(null)}
                        value="all"
                    >
                        All repos
                    </MenuRadioItem>
                    {workspaces.map((workspace) => (
                        <MenuRadioItem
                            key={workspace.id}
                            onClick={() => setActiveWorkspace(workspace.id)}
                            value={workspace.id}
                        >
                            {workspace.name}
                        </MenuRadioItem>
                    ))}
                </MenuRadioGroup>
                <MenuSeparator />
                <MenuItem onClick={openManageWorkspaces}>
                    <Settings2 />
                    Manage workspaces...
                </MenuItem>
            </MenuSubPopup>
        </MenuSub>
    );
}
