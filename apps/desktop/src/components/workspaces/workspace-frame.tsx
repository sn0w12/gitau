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
    onRemove?: (repoPath: string) => void;
    placeholderIndex?: number;
    placeholderHeight?: number;
    ghostIndex?: number;
    ghostPath?: string;
}

function RepoList({
    frameId,
    entries,
    onRemove,
    placeholderIndex,
    placeholderHeight,
    ghostIndex,
    ghostPath,
}: RepoListProps) {
    return (
        <div className="min-h-0 flex-1">
            <ScrollArea
                className="h-full"
                scrollBar={false}
                scrollFade
                scrollX={false}
            >
                <div
                    className="flex flex-col gap-1 px-1 pb-1"
                    data-frame-list={frameId}
                >
                    {entries.map((entry, index) => (
                        <Fragment key={entry.path}>
                            {placeholderIndex === index ? (
                                <div
                                    className="shrink-0 rounded-xl"
                                    style={{ height: placeholderHeight ?? 34 }}
                                />
                            ) : null}
                            {ghostIndex === index && ghostPath ? (
                                <WorkspaceRepoPanel
                                    ghost
                                    repoPath={ghostPath}
                                />
                            ) : null}
                            <WorkspaceRepoPanel
                                onRemove={onRemove}
                                repoPath={entry.path}
                            />
                        </Fragment>
                    ))}
                    {placeholderIndex === entries.length ? (
                        <div
                            className="shrink-0 rounded-xl"
                            style={{ height: placeholderHeight ?? 34 }}
                        />
                    ) : null}
                    {ghostIndex === entries.length && ghostPath ? (
                        <WorkspaceRepoPanel ghost repoPath={ghostPath} />
                    ) : null}
                </div>
            </ScrollArea>
        </div>
    );
}

export function UnfiledFrame({
    entries,
    placeholderIndex,
    placeholderHeight,
    ghostIndex,
    ghostPath,
}: {
    entries: RepositoryEntry[];
    placeholderIndex?: number;
    placeholderHeight?: number;
    ghostIndex?: number;
    ghostPath?: string;
}) {
    return (
        <Frame
            className="flex h-full w-72 shrink-0 flex-col"
            data-frame-id={UNFILED_FRAME_ID}
        >
            <div className="flex min-h-0 flex-1 flex-col">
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
                    placeholderHeight={placeholderHeight}
                    placeholderIndex={placeholderIndex}
                />
            </div>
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
    editing: boolean;
    canMoveLeft: boolean;
    canMoveRight: boolean;
    onStartRename: () => void;
    onCancelRename: () => void;
    onCommitName: (name: string) => WorkspaceNameError | null;
    onDelete: () => void;
    onMove: (offset: number) => void;
    onRemoveRepo: (repoPath: string) => void;
    placeholderIndex?: number;
    placeholderHeight?: number;
    ghostIndex?: number;
    ghostPath?: string;
}

export function WorkspaceFrame({
    workspace,
    entries,
    editing,
    canMoveLeft,
    canMoveRight,
    onStartRename,
    onCancelRename,
    onCommitName,
    onDelete,
    onMove,
    onRemoveRepo,
    placeholderIndex,
    placeholderHeight,
    ghostIndex,
    ghostPath,
}: WorkspaceFrameProps) {
    return (
        <div
            data-frame-id={workspace.id}
            data-frame-sortable={workspace.id}
            className="h-full w-72 shrink-0"
        >
            <Frame className="group/frame flex h-full flex-col">
                <div className="flex min-h-0 flex-1 flex-col">
                    <div className="flex items-center gap-1 px-2 py-1">
                        <div
                            data-frame-handle={workspace.id}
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
                        onRemove={onRemoveRepo}
                        placeholderHeight={placeholderHeight}
                        placeholderIndex={placeholderIndex}
                    />
                </div>
            </Frame>
        </div>
    );
}
