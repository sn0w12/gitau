import { Dnd, useDragState } from "@gitau/dnd";
import {
    ArrowLeft,
    ArrowRight,
    MoreHorizontal,
    Pencil,
    Trash,
} from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Frame } from "@/components/ui/frame";
import {
    Menu,
    MenuItem,
    MenuPopup,
    MenuSeparator,
    MenuTrigger,
} from "@/components/ui/menu";
import { Scritto } from "@/components/ui/scritto";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { Workspace, WorkspaceNameError } from "@/lib/workspaces/types";
import { UNFILED_FRAME_ID } from "@/lib/workspaces/types";
import type { RepositoryEntry } from "@/stores/repository-store";

import { WorkspaceRepoPanel } from "./workspace-repo-panel";

interface RepoListProps {
    frameId: string;
    entries: RepositoryEntry[];
    placeholderIndex?: number | null;
    onRemove?: (repoPath: string) => void;
    ghostIndex?: number;
    ghostPath?: string;
}

function Gap({ height }: { height: number }) {
    return <div className="shrink-0 rounded-xl" style={{ height }} />;
}

function RepoList({
    frameId,
    entries,
    placeholderIndex,
    onRemove,
    ghostIndex,
    ghostPath,
}: RepoListProps) {
    const drag = useDragState();
    const gapHeight = drag.source?.rect.height ?? 34;
    const copyFromHere =
        drag.status === "dragging" &&
        drag.modifiers.shift &&
        drag.source?.group === frameId;

    return (
        <ScrollArea
            className="h-full"
            scrollBar={false}
            scrollFade
            scrollX={false}
        >
            <div className="flex flex-col gap-1 px-1 pb-1">
                {entries.map((entry, index) => (
                    <Fragment key={entry.path}>
                        {!copyFromHere && placeholderIndex === index ? (
                            <Gap height={gapHeight} />
                        ) : null}
                        {ghostIndex === index && ghostPath ? (
                            <div className="pointer-events-none select-none">
                                <WorkspaceRepoPanel repoPath={ghostPath} />
                            </div>
                        ) : null}
                        <Dnd.Sortable
                            className="cursor-grab active:cursor-grabbing"
                            data={{ repoPath: entry.path }}
                            group={frameId}
                            id={entry.path}
                            index={index}
                            type="repo"
                        >
                            <WorkspaceRepoPanel
                                onRemove={onRemove}
                                repoPath={entry.path}
                            />
                        </Dnd.Sortable>
                    </Fragment>
                ))}
                {!copyFromHere && placeholderIndex === entries.length ? (
                    <Gap height={gapHeight} />
                ) : null}
            </div>
        </ScrollArea>
    );
}

export function UnfiledFrame({ entries }: { entries: RepositoryEntry[] }) {
    const drag = useDragState();
    const copyFromHere =
        drag.status === "dragging" &&
        drag.modifiers.shift &&
        drag.source?.group === UNFILED_FRAME_ID;
    const ghostPath = copyFromHere ? String(drag.source?.id ?? "") : undefined;
    const ghostIndex = ghostPath
        ? entries.findIndex((entry) => entry.path === ghostPath)
        : -1;

    return (
        <Frame className="flex h-full w-72 shrink-0 flex-col">
            <Dnd.SortableGroup
                accept="repo"
                axis="y"
                className="flex min-h-0 flex-1 flex-col"
                id={UNFILED_FRAME_ID}
            >
                {({ placeholderIndex }) => (
                    <>
                        <div className="flex items-center gap-1 px-2 py-1 select-none">
                            <span className="min-w-0 flex-1 truncate text-sm font-medium">
                                Unfiled
                            </span>
                            <span className="font-mono text-xs text-muted-foreground">
                                <Scritto value={entries.length} />
                            </span>
                        </div>
                        <RepoList
                            entries={entries}
                            frameId={UNFILED_FRAME_ID}
                            ghostIndex={ghostIndex}
                            ghostPath={ghostPath}
                            placeholderIndex={placeholderIndex}
                        />
                    </>
                )}
            </Dnd.SortableGroup>
        </Frame>
    );
}

function WorkspaceNameInput({
    initialName,
    onCommit,
    onCancel,
}: {
    initialName: string;
    onCommit: (name: string) => WorkspaceNameError | null;
    onCancel: () => void;
}) {
    const [name, setName] = useState(initialName);
    const [invalid, setInvalid] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const input = inputRef.current;
        if (!input) return;
        input.focus();
        input.select();
    }, []);

    return (
        <input
            ref={inputRef}
            aria-invalid={invalid || undefined}
            aria-label="Workspace name"
            className={cn(
                "h-5 min-w-0 flex-1 rounded-none border-0 bg-transparent p-0 text-sm leading-5 font-medium outline-none",
                invalid && "text-destructive-foreground"
            )}
            onBlur={() => {
                if (onCommit(name)) onCancel();
            }}
            onChange={(event) => {
                setName(event.target.value);
                setInvalid(false);
            }}
            onKeyDown={(event) => {
                if (event.key === "Enter") {
                    event.preventDefault();
                    if (onCommit(name)) setInvalid(true);
                }
                if (event.key === "Escape") {
                    event.preventDefault();
                    onCancel();
                }
            }}
            value={name}
        />
    );
}

export interface WorkspaceFrameProps {
    workspace: Workspace;
    entries: RepositoryEntry[];
    index: number;
    editing: boolean;
    canMoveLeft: boolean;
    canMoveRight: boolean;
    onStartRename: () => void;
    onCancelRename: () => void;
    onCommitName: (name: string) => WorkspaceNameError | null;
    onDelete: () => void;
    onMove: (offset: number) => void;
    onRemoveRepo: (repoPath: string) => void;
}

export function WorkspaceFrame({
    workspace,
    entries,
    index,
    editing,
    canMoveLeft,
    canMoveRight,
    onStartRename,
    onCancelRename,
    onCommitName,
    onDelete,
    onMove,
    onRemoveRepo,
}: WorkspaceFrameProps) {
    const handleRef = useRef<HTMLDivElement>(null);
    const drag = useDragState();
    const copyFromHere =
        drag.status === "dragging" &&
        drag.modifiers.shift &&
        drag.source?.group === workspace.id;
    const ghostPath = copyFromHere ? String(drag.source?.id ?? "") : undefined;
    const ghostIndex = ghostPath
        ? entries.findIndex((entry) => entry.path === ghostPath)
        : -1;

    return (
        <Dnd.Sortable
            className="h-full w-72 shrink-0"
            disabled={editing}
            handle={handleRef}
            id={workspace.id}
            index={index}
            type="frame"
        >
            <Frame className="group/frame flex h-full flex-col">
                <Dnd.SortableGroup
                    accept="repo"
                    axis="y"
                    className="flex min-h-0 flex-1 flex-col"
                    id={workspace.id}
                >
                    {({ placeholderIndex }) => (
                        <>
                            <div className="flex items-center gap-1 px-2 py-1">
                                <div
                                    ref={handleRef}
                                    className="flex min-w-0 flex-1 cursor-grab items-center gap-1 select-none active:cursor-grabbing"
                                >
                                    {editing ? (
                                        <WorkspaceNameInput
                                            initialName={workspace.name}
                                            onCancel={onCancelRename}
                                            onCommit={onCommitName}
                                        />
                                    ) : (
                                        <span className="min-w-0 flex-1 truncate text-sm font-medium">
                                            {workspace.name}
                                        </span>
                                    )}
                                    <span className="font-mono text-xs text-muted-foreground">
                                        <Scritto value={entries.length} />
                                    </span>
                                </div>
                                <Menu>
                                    <MenuTrigger
                                        render={
                                            <Button
                                                aria-label={`Actions for ${workspace.name}`}
                                                size="icon-2xs"
                                                variant="ghost"
                                            />
                                        }
                                    >
                                        <MoreHorizontal />
                                    </MenuTrigger>
                                    <MenuPopup align="end" side="bottom">
                                        <MenuItem onClick={onStartRename}>
                                            <Pencil />
                                            Rename
                                        </MenuItem>
                                        <MenuSeparator />
                                        <MenuItem
                                            disabled={!canMoveLeft}
                                            onClick={() => onMove(-1)}
                                        >
                                            <ArrowLeft />
                                            Move left
                                        </MenuItem>
                                        <MenuItem
                                            disabled={!canMoveRight}
                                            onClick={() => onMove(1)}
                                        >
                                            <ArrowRight />
                                            Move right
                                        </MenuItem>
                                        <MenuSeparator />
                                        <MenuItem
                                            variant="destructive"
                                            onClick={onDelete}
                                        >
                                            <Trash />
                                            Delete
                                        </MenuItem>
                                    </MenuPopup>
                                </Menu>
                            </div>
                            <RepoList
                                entries={entries}
                                frameId={workspace.id}
                                ghostIndex={ghostIndex}
                                ghostPath={ghostPath}
                                placeholderIndex={placeholderIndex}
                                onRemove={onRemoveRepo}
                            />
                        </>
                    )}
                </Dnd.SortableGroup>
            </Frame>
        </Dnd.Sortable>
    );
}
