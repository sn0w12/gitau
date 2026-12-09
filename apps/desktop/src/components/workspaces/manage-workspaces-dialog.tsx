import { useSelector } from "@tanstack/react-store";
import { Plus } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { flushSync } from "react-dom";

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

const FLIP_EASING = "cubic-bezier(0.23, 1, 0.32, 1)";
const FLIP_DURATION = 180;

interface DragOrigin {
    pointerId: number;
    startX: number;
    startY: number;
    dx: number;
    dy: number;
    active: boolean;
}

interface RepoDrag extends DragOrigin {
    kind: "repo";
    element: HTMLElement;
    repoPath: string;
    frameId: string;
    height: number;
}

interface FrameDrag extends DragOrigin {
    kind: "frame";
    element: HTMLElement;
    workspaceId: string;
}

type ActiveDrag = RepoDrag | FrameDrag;

interface RepoDropTarget {
    frameId: string;
    index: number;
}

function frameElement(frameId: string): HTMLElement | null {
    return (
        [...document.querySelectorAll<HTMLElement>("[data-frame-id]")].find(
            (element) => element.dataset.frameId === frameId
        ) ?? null
    );
}

function repoPanelElement(
    frameId: string,
    repoPath: string
): HTMLElement | null {
    const frame = frameElement(frameId);
    if (!frame) return null;
    return (
        [...frame.querySelectorAll<HTMLElement>("[data-repo-panel]")].find(
            (element) => element.dataset.repoPanel === repoPath
        ) ?? null
    );
}

function frameSortableElement(workspaceId: string): HTMLElement | null {
    return (
        [
            ...document.querySelectorAll<HTMLElement>("[data-frame-sortable]"),
        ].find((element) => element.dataset.frameSortable === workspaceId) ??
        null
    );
}

function repoDropAt(
    x: number,
    y: number,
    dragged: HTMLElement
): RepoDropTarget | null {
    for (const frame of document.querySelectorAll<HTMLElement>(
        "[data-frame-id]"
    )) {
        const bounds = frame.getBoundingClientRect();
        if (
            x < bounds.left ||
            x > bounds.right ||
            y < bounds.top ||
            y > bounds.bottom
        ) {
            continue;
        }
        const frameId = frame.dataset.frameId;
        if (!frameId) return null;
        const panels = [
            ...frame.querySelectorAll<HTMLElement>("[data-repo-panel]"),
        ].filter((panel) => panel !== dragged);
        let index = panels.length;
        for (const [panelIndex, panel] of panels.entries()) {
            const rect = panel.getBoundingClientRect();
            if (y < rect.top + rect.height / 2) {
                index = panelIndex;
                break;
            }
        }
        return { frameId, index };
    }
    return null;
}

function frameDropAt(
    x: number,
    y: number,
    dragged: HTMLElement
): number | null {
    const row = document.querySelector<HTMLElement>(
        '[data-slot="workspace-frames"]'
    );
    if (!row) return null;
    const bounds = row.getBoundingClientRect();
    if (y < bounds.top || y > bounds.bottom) return null;
    const frames = [
        ...row.querySelectorAll<HTMLElement>("[data-frame-sortable]"),
    ].filter((frame) => frame !== dragged);
    for (const [index, frame] of frames.entries()) {
        const rect = frame.getBoundingClientRect();
        if (x < rect.left + rect.width / 2) return index;
    }
    return frames.length;
}

function activateDragElement(element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    element.style.position = "fixed";
    element.style.left = "0px";
    element.style.top = "0px";
    element.style.right = "auto";
    element.style.bottom = "auto";
    element.style.width = `${rect.width}px`;
    element.style.height = `${rect.height}px`;
    element.style.margin = "0";
    element.style.border = "none";
    element.style.padding = "0";
    element.style.background = "transparent";
    element.style.color = "inherit";
    element.style.overflow = "visible";
    element.style.zIndex = "60";
    element.style.willChange = "transform";
    element.style.transform = "translate(0px, 0px)";
    if (typeof element.showPopover === "function") {
        element.setAttribute("popover", "manual");
        element.showPopover();
        element.dataset.dragLayer = "true";
    }
    const origin = element.getBoundingClientRect();
    element.style.left = `${rect.left - origin.left}px`;
    element.style.top = `${rect.top - origin.top}px`;
}

function clearDragStyles(element: HTMLElement) {
    if (element.dataset.dragLayer === "true") {
        delete element.dataset.dragLayer;
        if (element.matches(":popover-open")) element.hidePopover();
    }
    element.removeAttribute("popover");
    element.style.position = "";
    element.style.left = "";
    element.style.top = "";
    element.style.right = "";
    element.style.bottom = "";
    element.style.width = "";
    element.style.height = "";
    element.style.margin = "";
    element.style.border = "";
    element.style.padding = "";
    element.style.background = "";
    element.style.color = "";
    element.style.overflow = "";
    element.style.zIndex = "";
    element.style.transform = "";
    element.style.willChange = "";
    element.style.cursor = "";
    element.style.touchAction = "";
}

function glide(element: HTMLElement, from: DOMRect, to: DOMRect) {
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    element.animate(
        [
            { transform: `translate(${dx}px, ${dy}px)` },
            { transform: "translate(0px, 0px)" },
        ],
        {
            duration: FLIP_DURATION,
            easing: FLIP_EASING,
        }
    );
}

function snapshotRects(
    selector: string,
    exclude: readonly (HTMLElement | null)[]
): Map<HTMLElement, DOMRect> {
    const rects = new Map<HTMLElement, DOMRect>();
    for (const element of document.querySelectorAll<HTMLElement>(selector)) {
        if (exclude.includes(element)) continue;
        rects.set(element, element.getBoundingClientRect());
    }
    return rects;
}

function animateLayoutShift(
    rects: Map<HTMLElement, DOMRect>,
    selector: string,
    animations: Animation[],
    exclude: readonly (HTMLElement | null)[]
): void {
    for (const animation of animations) animation.cancel();
    animations.length = 0;
    for (const element of document.querySelectorAll<HTMLElement>(selector)) {
        if (exclude.includes(element)) continue;
        const before = rects.get(element);
        if (!before) continue;
        const after = element.getBoundingClientRect();
        const dx = before.left - after.left;
        const dy = before.top - after.top;
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
        animations.push(
            element.animate(
                [
                    { transform: `translate(${dx}px, ${dy}px)` },
                    { transform: "translate(0px, 0px)" },
                ],
                {
                    duration: FLIP_DURATION,
                    easing: FLIP_EASING,
                }
            )
        );
    }
}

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
    const [repoPreview, setRepoPreview] = useState<RepoDropTarget | null>(null);
    const [framePreview, setFramePreview] = useState<number | null>(null);
    const [activeFrame, setActiveFrame] = useState<string | null>(null);
    const [copyMode, setCopyMode] = useState(false);
    const [activeRepo, setActiveRepo] = useState<{
        frameId: string;
        repoPath: string;
        height: number;
    } | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const dragRef = useRef<ActiveDrag | null>(null);
    const detachRef = useRef<(() => void) | null>(null);
    const repoPreviewRef = useRef<RepoDropTarget | null>(null);
    const framePreviewRef = useRef<number | null>(null);
    const copyModeRef = useRef(false);
    const repoAnimationsRef = useRef<Animation[]>([]);
    const frameAnimationsRef = useRef<Animation[]>([]);

    useEffect(
        () => () => {
            detachRef.current?.();
            detachRef.current = null;
            dragRef.current = null;
            repoAnimationsRef.current.forEach((animation) =>
                animation.cancel()
            );
            repoAnimationsRef.current = [];
            frameAnimationsRef.current.forEach((animation) =>
                animation.cancel()
            );
            frameAnimationsRef.current = [];
        },
        []
    );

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

    const sourceEntries = (frameId: string) =>
        frameId === UNFILED_FRAME_ID
            ? unfiled
            : (membersByWorkspace.get(frameId) ?? []);

    const repoOriginIndex = (frameId: string) => {
        if (!activeRepo) return -1;
        const key = activeRepo.repoPath.toLowerCase();
        return sourceEntries(frameId).findIndex(
            (entry) => entry.path.toLowerCase() === key
        );
    };

    const applyRepoPreview = (
        target: RepoDropTarget | null,
        dragged: HTMLElement
    ) => {
        const current = repoPreviewRef.current;
        if (
            current === target ||
            (current &&
                target &&
                current.frameId === target.frameId &&
                current.index === target.index)
        ) {
            return;
        }
        const rects = snapshotRects("[data-repo-panel]", [dragged]);
        flushSync(() => {
            repoPreviewRef.current = target;
            setRepoPreview(target);
        });
        animateLayoutShift(
            rects,
            "[data-repo-panel]",
            repoAnimationsRef.current,
            [dragged]
        );
    };

    const applyFramePreview = (target: number | null, dragged: HTMLElement) => {
        if (framePreviewRef.current === target) return;
        const rects = snapshotRects("[data-frame-sortable]", [dragged]);
        flushSync(() => {
            framePreviewRef.current = target;
            setFramePreview(target);
        });
        animateLayoutShift(
            rects,
            "[data-frame-sortable]",
            frameAnimationsRef.current,
            [dragged]
        );
    };

    const applyCopyMode = (next: boolean, dragged: HTMLElement) => {
        if (copyModeRef.current === next) return;
        const rects = snapshotRects("[data-repo-panel]", [dragged]);
        flushSync(() => {
            copyModeRef.current = next;
            setCopyMode(next);
        });
        animateLayoutShift(
            rects,
            "[data-repo-panel]",
            repoAnimationsRef.current,
            [dragged]
        );
    };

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

    const endDrag = (drag: ActiveDrag, animateHome: boolean) => {
        detachRef.current?.();
        detachRef.current = null;
        dragRef.current = null;
        clearDragStyles(drag.element);
        repoPreviewRef.current = null;
        framePreviewRef.current = null;
        setRepoPreview(null);
        setFramePreview(null);
        setActiveRepo(null);
        setActiveFrame(null);
        setCopyMode(false);
        copyModeRef.current = false;
        if (animateHome && drag.active && (drag.dx || drag.dy)) {
            drag.element.animate(
                [
                    { transform: `translate(${drag.dx}px, ${drag.dy}px)` },
                    { transform: "translate(0px, 0px)" },
                ],
                {
                    duration: FLIP_DURATION,
                    easing: FLIP_EASING,
                }
            );
        }
    };

    const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        const target = event.target as HTMLElement;
        if (
            target.closest("button, input, textarea, select, a, [data-no-drag]")
        ) {
            return;
        }

        const panel = target.closest<HTMLElement>("[data-repo-panel]");
        const handle = target.closest<HTMLElement>("[data-frame-handle]");
        const frame = target.closest<HTMLElement>("[data-frame-sortable]");

        let drag: ActiveDrag | null = null;
        if (panel) {
            const owner = panel.closest<HTMLElement>("[data-frame-id]");
            const repoPath = panel.dataset.repoPanel;
            const frameId = owner?.dataset.frameId;
            if (!repoPath || !frameId) return;
            const rect = panel.getBoundingClientRect();
            drag = {
                kind: "repo",
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                dx: 0,
                dy: 0,
                active: false,
                element: panel,
                repoPath,
                frameId,
                height: rect.height,
            };
        } else if (handle && frame) {
            const workspaceId = frame.dataset.frameSortable;
            if (!workspaceId) return;
            drag = {
                kind: "frame",
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                dx: 0,
                dy: 0,
                active: false,
                element: frame,
                workspaceId,
            };
        }
        if (!drag) return;

        event.preventDefault();
        drag.element.style.touchAction = "none";
        if (typeof drag.element.setPointerCapture === "function") {
            drag.element.setPointerCapture(event.pointerId);
        }
        if (drag.kind === "repo") setCopyMode(event.shiftKey);
        dragRef.current = drag;

        const move = (moveEvent: PointerEvent) => {
            if (moveEvent.pointerId !== drag.pointerId) return;
            const dx = moveEvent.clientX - drag.startX;
            const dy = moveEvent.clientY - drag.startY;
            if (!drag.active && Math.hypot(dx, dy) < 4) return;

            if (!drag.active) {
                drag.active = true;
                const selector =
                    drag.kind === "repo"
                        ? "[data-repo-panel]"
                        : "[data-frame-sortable]";
                const animations =
                    drag.kind === "repo"
                        ? repoAnimationsRef.current
                        : frameAnimationsRef.current;
                const rects = snapshotRects(selector, [drag.element]);
                const repoTarget =
                    drag.kind === "repo"
                        ? repoDropAt(
                              moveEvent.clientX,
                              moveEvent.clientY,
                              drag.element
                          )
                        : null;
                const frameTarget =
                    drag.kind === "frame"
                        ? frameDropAt(
                              moveEvent.clientX,
                              moveEvent.clientY,
                              drag.element
                          )
                        : null;

                activateDragElement(drag.element);
                if (drag.kind === "repo") {
                    setActiveRepo({
                        frameId: drag.frameId,
                        repoPath: drag.repoPath,
                        height: drag.height,
                    });
                    copyModeRef.current = moveEvent.shiftKey;
                    setCopyMode(moveEvent.shiftKey);
                } else {
                    setActiveFrame(drag.workspaceId);
                }
                flushSync(() => {
                    if (drag.kind === "repo") {
                        repoPreviewRef.current = repoTarget;
                        setRepoPreview(repoTarget);
                    } else {
                        framePreviewRef.current = frameTarget;
                        setFramePreview(frameTarget);
                    }
                });
                animateLayoutShift(rects, selector, animations, [drag.element]);
            } else if (drag.kind === "repo") {
                applyCopyMode(moveEvent.shiftKey, drag.element);
                applyRepoPreview(
                    repoDropAt(
                        moveEvent.clientX,
                        moveEvent.clientY,
                        drag.element
                    ),
                    drag.element
                );
            } else {
                applyFramePreview(
                    frameDropAt(
                        moveEvent.clientX,
                        moveEvent.clientY,
                        drag.element
                    ),
                    drag.element
                );
            }

            drag.dx = dx;
            drag.dy = dy;
            drag.element.style.transform = `translate(${dx}px, ${dy}px)`;
        };

        const up = (upEvent: PointerEvent) => {
            if (upEvent.pointerId !== drag.pointerId) return;
            if (!drag.active) {
                endDrag(drag, false);
                return;
            }
            const from = drag.element.getBoundingClientRect();

            if (drag.kind === "repo") {
                const drop = repoDropAt(
                    upEvent.clientX,
                    upEvent.clientY,
                    drag.element
                );
                const copy = upEvent.shiftKey;
                const panelRects = snapshotRects("[data-repo-panel]", [
                    drag.element,
                ]);
                clearDragStyles(drag.element);
                if (!drop) {
                    flushSync(() => endDrag(drag, true));
                    animateLayoutShift(
                        panelRects,
                        "[data-repo-panel]",
                        repoAnimationsRef.current,
                        [drag.element]
                    );
                    return;
                }
                const { frameId, index } = drop;
                detachRef.current?.();
                detachRef.current = null;
                dragRef.current = null;
                repoPreviewRef.current = null;
                copyModeRef.current = false;
                flushSync(() => {
                    setRepoPreview(null);
                    setActiveRepo(null);
                    setCopyMode(false);
                    if (
                        frameId === UNFILED_FRAME_ID &&
                        drag.frameId === UNFILED_FRAME_ID
                    ) {
                        const lowered = drag.repoPath.toLowerCase();
                        const remaining = unfiled.filter(
                            (entry) => entry.path.toLowerCase() !== lowered
                        );
                        moveRepoBefore(
                            drag.repoPath,
                            remaining[index]?.path ?? null
                        );
                    } else {
                        if (
                            !copy &&
                            frameId === UNFILED_FRAME_ID &&
                            drag.frameId !== UNFILED_FRAME_ID
                        ) {
                            notifyUnfiledRemoval(drag.repoPath, drag.frameId);
                        }
                        dropRepo({
                            repoPath: drag.repoPath,
                            fromFrameId: drag.frameId,
                            toFrameId: frameId,
                            toIndex: index,
                            copy,
                        });
                    }
                });
                const landed = repoPanelElement(frameId, drag.repoPath);
                if (landed) glide(landed, from, landed.getBoundingClientRect());
                animateLayoutShift(
                    panelRects,
                    "[data-repo-panel]",
                    repoAnimationsRef.current,
                    [drag.element, landed]
                );
                return;
            }

            const index = frameDropAt(
                upEvent.clientX,
                upEvent.clientY,
                drag.element
            );
            const frameRects = snapshotRects("[data-frame-sortable]", [
                drag.element,
            ]);
            clearDragStyles(drag.element);
            if (index === null) {
                flushSync(() => endDrag(drag, true));
                animateLayoutShift(
                    frameRects,
                    "[data-frame-sortable]",
                    frameAnimationsRef.current,
                    [drag.element]
                );
                return;
            }
            detachRef.current?.();
            detachRef.current = null;
            dragRef.current = null;
            framePreviewRef.current = null;
            copyModeRef.current = false;
            flushSync(() => {
                setFramePreview(null);
                setActiveFrame(null);
                setCopyMode(false);
                reorderWorkspace(drag.workspaceId, index);
            });
            const landed = frameSortableElement(drag.workspaceId);
            if (landed) glide(landed, from, landed.getBoundingClientRect());
            animateLayoutShift(
                frameRects,
                "[data-frame-sortable]",
                frameAnimationsRef.current,
                [drag.element, landed]
            );
        };

        const cancel = (cancelEvent: PointerEvent) => {
            if (cancelEvent.pointerId !== drag.pointerId) return;
            endDrag(drag, true);
        };

        const detach = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
            window.removeEventListener("pointercancel", cancel);
        };
        detachRef.current = detach;
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", cancel);
    };

    const previewFor = (frameId: string) => {
        if (!repoPreview || !activeRepo) return undefined;
        if (repoPreview.frameId !== frameId) return undefined;
        if (copyMode && frameId === activeRepo.frameId) return undefined;
        if (frameId !== activeRepo.frameId) return repoPreview.index;
        const origin = repoOriginIndex(frameId);
        if (origin === -1) return repoPreview.index;
        return repoPreview.index < origin
            ? repoPreview.index
            : repoPreview.index + 1;
    };

    const ghostIndexFor = (frameId: string) => {
        if (!copyMode || !activeRepo || activeRepo.frameId !== frameId) {
            return undefined;
        }
        const origin = repoOriginIndex(frameId);
        return origin >= 0 ? origin : undefined;
    };

    const ghostRepoPath = copyMode ? activeRepo?.repoPath : undefined;

    const frameInsertIndex = (() => {
        if (framePreview === null) return null;
        const origin = activeFrame
            ? workspaces.findIndex((workspace) => workspace.id === activeFrame)
            : -1;
        if (origin === -1) return framePreview;
        return framePreview < origin ? framePreview : framePreview + 1;
    })();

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
                <div className="h-[min(62vh,34rem)] min-h-0 px-6 pb-4">
                    <div
                        ref={scrollRef}
                        className="h-full overflow-x-auto overflow-y-hidden"
                        onPointerDown={startDrag}
                    >
                        <div
                            className="flex h-full w-max gap-2 pb-1"
                            data-slot="workspace-frames"
                        >
                            <UnfiledFrame
                                entries={unfiled}
                                ghostIndex={ghostIndexFor(UNFILED_FRAME_ID)}
                                ghostPath={ghostRepoPath}
                                placeholderHeight={activeRepo?.height}
                                placeholderIndex={previewFor(UNFILED_FRAME_ID)}
                            />
                            {workspaces.map((workspace, index) => (
                                <Fragment key={workspace.id}>
                                    {frameInsertIndex === index ? (
                                        <div className="h-full w-72 shrink-0" />
                                    ) : null}
                                    <WorkspaceFrame
                                        canMoveLeft={index > 0}
                                        canMoveRight={
                                            index < workspaces.length - 1
                                        }
                                        editing={editingId === workspace.id}
                                        entries={
                                            membersByWorkspace.get(
                                                workspace.id
                                            ) ?? []
                                        }
                                        ghostIndex={ghostIndexFor(workspace.id)}
                                        ghostPath={ghostRepoPath}
                                        onCancelRename={() =>
                                            setEditingId(null)
                                        }
                                        onCommitName={(name) =>
                                            handleCommitName(workspace.id, name)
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
                                        placeholderHeight={activeRepo?.height}
                                        placeholderIndex={previewFor(
                                            workspace.id
                                        )}
                                        workspace={workspace}
                                    />
                                </Fragment>
                            ))}
                            {frameInsertIndex === workspaces.length ? (
                                <div className="h-full w-72 shrink-0" />
                            ) : null}
                        </div>
                    </div>
                </div>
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
