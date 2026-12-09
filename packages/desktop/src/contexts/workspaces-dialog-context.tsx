import { createContext, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { ManageWorkspacesDialog } from "@/components/workspaces/manage-workspaces-dialog";

interface WorkspacesDialogValue {
    openManageWorkspaces: () => void;
}

const WorkspacesDialogContext = createContext<WorkspacesDialogValue>({
    openManageWorkspaces: () => {},
});

export function WorkspacesDialogProvider({
    children,
}: {
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const value = useMemo(
        () => ({ openManageWorkspaces: () => setOpen(true) }),
        []
    );

    return (
        <WorkspacesDialogContext.Provider value={value}>
            {children}
            <ManageWorkspacesDialog
                open={open}
                onClose={() => setOpen(false)}
            />
        </WorkspacesDialogContext.Provider>
    );
}

export function useWorkspacesDialog(): WorkspacesDialogValue {
    return useContext(WorkspacesDialogContext);
}
