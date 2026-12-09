import { Dnd } from "@gitau/dnd";
import type { DragEndEvent } from "@gitau/dnd";
import { useSelector } from "@tanstack/react-store";
import { Plus } from "lucide-react";
import { Fragment, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogHeader,
    DialogPopup,
    DialogTitle,
} from "@/components/ui/dialog";
import { DialogActions } from "@/components/ui/dialog-actions";
import { useConfirm } from "@/contexts/confirm-context";
import {
    selectUnfiledRepoEntries,
    selectWorkspaceMembers,
} from "@/lib/workspaces/selectors";
import { toastMembershipRemoved } from "@/lib/workspaces/toast";
import type { Workspace, WorkspaceNameError } from "@/lib/workspaces/types";
import { UNFILED_FRAME_ID } from "@/lib/workspaces/types";
import { moveRepoBefore, repositoryStore } from "@/stores/repository-store";
import { getSetting, setSetting } from "@/stores/settings-store";
import {
    createWorkspace,
    deleteWorkspace,
    dropRepo,
    removeRepoFromWorkspace,
    renameWorkspace,
    reorderWorkspace,
    workspaceNameError,
    workspaceStore,
} from "@/stores/workspace-store";

import { UnfiledFrame, WorkspaceFrame } from "./workspace-frame";

export function ManageWorkspacesDialog({
    open,
    onClose,
}: {
    open: boolean;
    onClose: () => void;
}) {
    const { confirm } = useConfirm();
    const repositoryState = useSelector(repositoryStore, (state) => state);
    const workspaceState = useSelector(workspaceStore, (state) => state);
    const [editingId, setEditingId] = useState<string | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);

    const workspaces = workspaceState.workspaces;
    const membersByWorkspace = useMemo(() => {
        const members = new Map<
            string,
            ReturnType<typeof selectWorkspaceMembers>
        >();
        for (const workspace of workspaces) {
            members.set(
                workspace.id,
                selectWorkspaceMembers(
                    repositoryState,
                    workspaceState,
                    workspace.id
                )
            );
        }
        return members;
    }, [repositoryState, workspaceState, workspaces]);
    const unfiled = useMemo(
        () => selectUnfiledRepoEntries(repositoryState, workspaceState),
        [repositoryState, workspaceState]
    );

    const handleCreate = () => {
        const id = createWorkspace();
        if (!id) return;
        setEditingId(id);
        requestAnimationFrame(() => {
            const viewport = scrollRef.current;
            if (viewport && typeof viewport.scrollTo === "function") {
                viewport.scrollTo({ left: viewport.scrollWidth });
            }
        });
    };

    const handleCommitName = (
        workspaceId: string,
        name: string
    ): WorkspaceNameError | null => {
        const error = workspaceNameError(name, workspaceId);
        if (error) return error;
        renameWorkspace(workspaceId, name);
        setEditingId(null);
        return null;
    };

    const handleDelete = async (workspace: Workspace) => {
        const result = await confirm({
            title: `Delete ${workspace.name}?`,
            description:
                "Repositories stay in the app. Repositories that are only in this workspace become unfiled.",
            confirmText: "Delete",
            variant: "destructive",
        });
        if (!result.confirmed) return;
        if (getSetting("newRepoDestination") === workspace.id) {
            setSetting("newRepoDestination", "current");
        }
        deleteWorkspace(workspace.id);
        setEditingId((current) => (current === workspace.id ? null : current));
    };

    const handleRemoveRepo = (workspace: Workspace, repoPath: string) => {
        const removal = removeRepoFromWorkspace(workspace.id, repoPath);
        if (!removal) return;
        toastMembershipRemoved(workspace, repoPath, removal.index);
    };

    const memberIndex = (workspace: Workspace, repoPath: string) => {
        const key = repoPath.toLowerCase();
        return workspace.repoPaths.findIndex(
            (path) => path.toLowerCase() === key
        );
    };

    const notifyUnfiledRemoval = (repoPath: string, fromFrameId: string) => {
        const workspace = workspaces.find(
            (candidate) => candidate.id === fromFrameId
        );
        if (!workspace) return;
        const index = memberIndex(workspace, repoPath);
        if (index >= 0) toastMembershipRemoved(workspace, repoPath, index);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        if (event.canceled || event.target === null) return;
        const { source, target, modifiers } = event;
        if (source.type === "frame") {
            reorderWorkspace(String(source.id), target.index);
            return;
        }
        if (source.type !== "repo") return;

        const data = source.data as { repoPath?: unknown } | undefined;
        const repoPath =
            typeof data?.repoPath === "string"
                ? data.repoPath
                : String(source.id);
        const fromFrameId = source.group;
        const toFrameId = target.group;
        const copy = modifiers.shift;

        if (
            toFrameId === UNFILED_FRAME_ID &&
            fromFrameId === UNFILED_FRAME_ID
        ) {
            const key = repoPath.toLowerCase();
            const remaining = unfiled.filter(
                (entry) => entry.path.toLowerCase() !== key
            );
            moveRepoBefore(repoPath, remaining[target.index]?.path ?? null);
            return;
        }

        if (!copy && toFrameId === UNFILED_FRAME_ID) {
            notifyUnfiledRemoval(repoPath, fromFrameId);
        }
        dropRepo({
            repoPath,
            fromFrameId,
            toFrameId,
            toIndex: target.index,
            copy,
        });
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (next) return;
                setEditingId(null);
                onClose();
            }}
        >
            <DialogPopup className="sm:max-w-[min(94vw,76rem)]">
                <DialogHeader className="flex-row items-center justify-between gap-4">
                    <DialogTitle>Workspaces</DialogTitle>
                    <Button
                        aria-label="New workspace"
                        className="shrink-0"
                        onClick={handleCreate}
                        size="icon"
                        variant="secondary"
                    >
                        <Plus />
                    </Button>
                </DialogHeader>
                <Dnd.Root
                    onDragEnd={handleDragEnd}
                    render={
                        <div className="h-[min(62vh,34rem)] min-h-0 px-6 pb-4" />
                    }
                >
                    <div
                        ref={scrollRef}
                        className="h-full overflow-x-auto overflow-y-hidden"
                    >
                        <Dnd.SortableGroup
                            accept="frame"
                            axis="x"
                            id="frames"
                            render={
                                <div
                                    className="flex h-full w-max gap-2 pb-1"
                                    data-slot="workspace-frames"
                                />
                            }
                        >
                            {({ placeholderIndex }) => (
                                <>
                                    <UnfiledFrame entries={unfiled} />
                                    {workspaces.map((workspace, index) => (
                                        <Fragment key={workspace.id}>
                                            {placeholderIndex === index ? (
                                                <div className="h-full w-72 shrink-0" />
                                            ) : null}
                                            <WorkspaceFrame
                                                canMoveLeft={index > 0}
                                                canMoveRight={
                                                    index <
                                                    workspaces.length - 1
                                                }
                                                editing={
                                                    editingId === workspace.id
                                                }
                                                entries={
                                                    membersByWorkspace.get(
                                                        workspace.id
                                                    ) ?? []
                                                }
                                                index={index}
                                                onCancelRename={() =>
                                                    setEditingId(null)
                                                }
                                                onCommitName={(name) =>
                                                    handleCommitName(
                                                        workspace.id,
                                                        name
                                                    )
                                                }
                                                onDelete={() =>
                                                    void handleDelete(workspace)
                                                }
                                                onMove={(offset) =>
                                                    reorderWorkspace(
                                                        workspace.id,
                                                        index + offset
                                                    )
                                                }
                                                onRemoveRepo={(repoPath) =>
                                                    handleRemoveRepo(
                                                        workspace,
                                                        repoPath
                                                    )
                                                }
                                                onStartRename={() =>
                                                    setEditingId(workspace.id)
                                                }
                                                workspace={workspace}
                                            />
                                        </Fragment>
                                    ))}
                                    {placeholderIndex === workspaces.length ? (
                                        <div className="h-full w-72 shrink-0" />
                                    ) : null}
                                </>
                            )}
                        </Dnd.SortableGroup>
                    </div>
                </Dnd.Root>
                <DialogActions
                    submitLabel="Done"
                    onSubmit={() => {
                        setEditingId(null);
                        onClose();
                    }}
                    showCancel={false}
                />
            </DialogPopup>
        </Dialog>
    );
}
