import { ChevronDown, FolderOpen, SquarePen } from "lucide-react";
import * as React from "react";
import { type ComponentType } from "react";

import { DelayedSpinner } from "@/components/diff/delayed-spinner";
import { DiffBody } from "@/components/diff/diff-body";
import { DiffSectionBar } from "@/components/diff/diff-section-bar";
import { DiffSessionGate } from "@/components/diff/diff-session-gate";
import { DiffStatusBar } from "@/components/diff/diff-viewer";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useDiffViewMode } from "@/hooks/changes/use-diff-view-mode";
import { useImageDiffViewMode } from "@/hooks/changes/use-image-diff-view-mode";
import { useFixedHeightWindow } from "@/hooks/diff/use-fixed-height-window";
import { useOpenInEditor } from "@/hooks/repositories/use-open-in-editor";
import { useRepoPath } from "@/hooks/repositories/use-repo-path";
import { useCommitDetail } from "@/hooks/repositories/use-repository-queries";
import { useRevealInFileManager } from "@/hooks/repositories/use-reveal-in-file-manager";
import { useSetting } from "@/hooks/settings/use-setting";
import type { CommitDetail, DiffRequest } from "@/lib/backend/protocol";
import type { DiffSessionState } from "@/lib/backend/streams/diff-session";
import type { RepoStateAction } from "@/lib/routing/repo-search";
import { pluralize } from "@/lib/utils";

import { SplitPath } from "../repo/split-path";
import {
    Collapsible,
    CollapsiblePanel,
    CollapsibleTrigger,
} from "../ui/collapsible";
import {
    ContextMenu,
    ContextMenuItem,
    ContextMenuPopup,
    ContextMenuTrigger,
} from "../ui/context-menu";
import {
    TooltipCreateHandle,
    TooltipPayloadHost,
    TooltipProvider,
    TooltipTrigger,
} from "../ui/tooltip";
import { ChangeIcon } from "./change-icon";

/**
 * All files of one commit with their diffs: the commit's file list beside a
 * diff stream scoped to the selected file. Streaming the whole commit would
 * make the last file wait for every earlier section to materialize.
 */
export function CommitDiffView({
    repoId,
    commitId,
    tabId,
    dispatch,
}: {
    repoId: number;
    commitId: string;
    tabId?: string;
    dispatch: React.ActionDispatch<[action: RepoStateAction]>;
}) {
    const repoPath = useRepoPath(repoId);
    const detail = useCommitDetail(repoId, commitId, false);
    const [selection, setSelection] = React.useState<{
        commitId: string;
        path: string | null;
    }>({ commitId, path: null });

    // Keep the previous commit's file list and diff painted while the next
    // commit's detail loads, instead of blanking the pane between commits.
    /* oxlint-disable react/refs */
    const lastDetail = React.useRef<CommitDetail | null>(null);
    if (detail.data) lastDetail.current = detail.data;
    const data = detail.data ?? lastDetail.current;

    const files = data?.files ?? [];
    const select = React.useCallback(
        (path: string) => setSelection({ commitId, path }),
        [commitId]
    );
    const selectedPath =
        selection.commitId === commitId ? selection.path : null;
    const activePath =
        selectedPath && files.some((file) => file.path === selectedPath)
            ? selectedPath
            : files[0]?.path;

    React.useEffect(() => {
        if (detail.data && detail.data.files.length === 0) {
            dispatch({ type: "CLEAR_SELECTION" });
        }
    }, [detail.data, dispatch]);

    if (!data) {
        if (detail.isError) {
            return (
                <div className="flex size-full flex-col items-center justify-center gap-2 p-4">
                    <Badge variant="destructive">diff failed</Badge>
                    <p className="max-w-prose text-center text-xs text-muted-foreground">
                        {detail.error.message}
                    </p>
                </div>
            );
        }
        return (
            <div className="flex size-full items-center justify-center">
                <DelayedSpinner className="size-6" />
            </div>
        );
    }

    const summary = data.summary;
    const description = descriptionOf(summary.message);

    return (
        <div className="flex size-full min-h-0 min-w-0">
            <CommitFileList
                files={files}
                activePath={activePath}
                repoPath={repoPath}
                onSelect={select}
            />
            <div className="ui-selectable flex min-w-0 flex-1 flex-col">
                {activePath && (
                    <CommitFileDiff
                        repoId={repoId}
                        commitId={commitId}
                        tabId={tabId}
                        path={activePath}
                        files={files}
                        commitMessage={summary.summaryLine}
                        commitDescription={description}
                        dispatch={dispatch}
                    />
                )}
            </div>
        </div>
    );
}

const handle = TooltipCreateHandle<ComponentType>();

const FILE_ROW_HEIGHT_PX = 30;

function descriptionOf(message: string): string | undefined {
    const [, ...body] = message.split("\n");
    return body.join("\n").trim() || undefined;
}

function CommitFileDiff({
    repoId,
    commitId,
    tabId,
    path,
    files,
    commitMessage,
    commitDescription,
    dispatch,
}: {
    repoId: number;
    commitId: string;
    tabId?: string;
    path: string;
    files: CommitDetail["files"];
    commitMessage: string;
    commitDescription?: string;
    dispatch: React.ActionDispatch<[action: RepoStateAction]>;
}) {
    const request = React.useMemo<DiffRequest>(
        () => ({
            comparison: { commitToParent: { commit: commitId } },
            paths: [path],
        }),
        [commitId, path]
    );
    const noop = React.useCallback(() => undefined, []);

    return (
        <DiffSessionGate
            repoId={repoId}
            request={request}
            tabId={tabId}
            pendingPath={path}
            onEmpty={noop}
        >
            {(state, _onRetry, controller) => (
                <CommitDiffContent
                    state={state}
                    controller={controller}
                    path={path}
                    files={files}
                    commitMessage={commitMessage}
                    commitDescription={commitDescription}
                    dispatch={dispatch}
                />
            )}
        </DiffSessionGate>
    );
}

function CommitDiffContent({
    state,
    controller,
    path,
    files,
    commitMessage,
    commitDescription,
    dispatch,
}: {
    state: DiffSessionState;
    controller: import("@/lib/backend/streams/diff-session").DiffSessionController;
    path: string;
    files: CommitDetail["files"];
    commitMessage: string;
    commitDescription?: string;
    dispatch: React.ActionDispatch<[action: RepoStateAction]>;
}) {
    const { mode, setMode } = useDiffViewMode();
    const { mode: imageMode, setMode: setImageMode } = useImageDiffViewMode();
    const section =
        state.sections.find((candidate) => candidate.path === path) ??
        state.sections[0];
    if (!section) return null;
    const activeIdx = Math.max(
        0,
        files.findIndex((file) => file.path === path)
    );
    const layout = state.layoutBySection.get(section.sectionId);
    const rowsBySection = state.rowsBySection.get(section.sectionId);
    const styles = state.stylesBySection.get(section.sectionId);

    return (
        <div
            className="ui-selectable flex size-full min-h-0 min-w-0 flex-col"
            data-session={state.sessionId}
            data-status={state.status}
            data-paths={path}
            data-active-idx={activeIdx}
        >
            <DiffSectionBar
                path={section.path}
                oldPath={section.oldPath}
                kind={section.kind}
                isCommitView
                commitMessage={commitMessage}
                commitDescription={commitDescription}
                mode={mode}
                onModeChange={setMode}
                imageMode={section.image ? imageMode : undefined}
                onImageModeChange={section.image ? setImageMode : undefined}
                dispatch={dispatch}
            />
            {layout && (
                <DiffBody
                    rowsBySection={rowsBySection}
                    sectionId={section.sectionId}
                    rowCount={layout.rowCount}
                    mode={mode}
                    imageMode={imageMode}
                    section={section}
                    image={state.imagesBySection.get(section.sectionId)}
                    onLoadImage={(sectionId) => {
                        void controller.ensureImage(sectionId);
                    }}
                    expansions={state.expansionsBySection.get(
                        section.sectionId
                    )}
                    oldLineCount={layout.oldLineCount}
                    canExpand={state.status === "completed"}
                    onExpand={(gapKey, direction, window) => {
                        void controller.expandContext(
                            section.sectionId,
                            gapKey,
                            direction,
                            window
                        );
                    }}
                    styles={styles}
                />
            )}
            <DiffStatusBar
                status={state.status}
                totalRows={state.totalRows}
                additions={state.additions}
                deletions={state.deletions}
            />
        </div>
    );
}

function CommitFileList({
    files,
    activePath,
    repoPath,
    onSelect,
}: {
    files: CommitDetail["files"];
    activePath: string | undefined;
    repoPath: string;
    onSelect: (path: string) => void;
}) {
    const { value: open, setValue: setOpen } = useSetting("commitFileListOpen");
    const { enabled, openInEditor } = useOpenInEditor();
    const revealInFileManager = useRevealInFileManager();

    const listRef = React.useRef<HTMLDivElement>(null);
    const { start, end, totalHeight, offsetTop } = useFixedHeightWindow({
        count: files.length,
        rowHeight: FILE_ROW_HEIGHT_PX,
        containerRef: listRef,
    });

    return (
        <Collapsible
            className="group flex min-h-0 flex-col border-r"
            open={open}
            onOpenChange={setOpen}
        >
            <CollapsibleTrigger className="group-data-closed:justify-left flex size-7.5 w-full shrink-0 touch-manipulation items-center justify-start gap-1 border-b px-1.5 text-sm group-data-closed:pr-0">
                <ChevronDown className="size-4.5 transition-[rotate] duration-200 ease-snappy group-data-closed:-rotate-90" />
                <span className="grid grid-cols-[1fr] transition-[grid-template-columns,opacity,filter] duration-100 group-data-closed:grid-cols-[0fr] group-data-closed:opacity-0 group-data-closed:blur-[1px]">
                    <span className="overflow-hidden text-xs whitespace-nowrap">
                        {files.length} {pluralize("Changed File", files.length)}
                    </span>
                </span>
            </CollapsibleTrigger>
            <CollapsiblePanel
                hidden={false}
                keepMounted
                className="min-h-0 w-[calc(var(--spacing)*64-1px)] flex-1 data-closed:w-7.5"
            >
                <ScrollArea
                    scrollFade
                    scrollX={false}
                    scrollBar={open}
                    viewportRef={listRef}
                >
                    <TooltipProvider delay={open ? 300 : 50}>
                        <ul
                            data-slot="commit-file-list"
                            className="relative min-w-full"
                            style={{
                                height: totalHeight,
                                paddingTop: offsetTop,
                            }}
                        >
                            {files.slice(start, end).map((file) => (
                                <CommitFileRow
                                    key={file.path}
                                    file={file}
                                    selected={file.path === activePath}
                                    repoPath={repoPath}
                                    enabled={enabled}
                                    onSelect={onSelect}
                                    onOpenInEditor={openInEditor}
                                    onRevealInFileManager={revealInFileManager}
                                />
                            ))}
                        </ul>
                        <TooltipPayloadHost handle={handle} side="right" />
                    </TooltipProvider>
                </ScrollArea>
            </CollapsiblePanel>
        </Collapsible>
    );
}

const CommitFileRow = React.memo(function CommitFileRow({
    file,
    selected,
    repoPath,
    enabled,
    onSelect,
    onOpenInEditor,
    onRevealInFileManager,
}: {
    file: CommitDetail["files"][number];
    selected: boolean;
    repoPath: string;
    enabled: boolean;
    onSelect: (path: string) => void;
    onOpenInEditor: (path: string, relativePath?: string) => Promise<void>;
    onRevealInFileManager: (
        path: string,
        relativePath?: string
    ) => Promise<void>;
}) {
    return (
        <TooltipTrigger
            handle={handle}
            payload={() => <SplitPath path={file.path} />}
            render={
                <li className="max-w-64" style={{ height: FILE_ROW_HEIGHT_PX }}>
                    <ContextMenu>
                        <ContextMenuTrigger
                            render={
                                <button
                                    type="button"
                                    aria-selected={selected}
                                    data-selected={selected || undefined}
                                    onClick={() => onSelect(file.path)}
                                    className="flex h-full w-full items-center gap-1.5 p-1.5 text-left hover:bg-accent data-selected:bg-accent/64"
                                >
                                    <ChangeIcon
                                        change={file.kind}
                                        className="size-4.5 min-w-4.5"
                                    />
                                    <SplitPath
                                        path={file.path}
                                        className="text-xs transition-[opacity,filter] duration-100 group-data-closed:opacity-0 group-data-closed:blur-[1px]"
                                    />
                                </button>
                            }
                        />
                        {repoPath && (
                            <ContextMenuPopup>
                                <ContextMenuItem
                                    disabled={!enabled}
                                    onClick={() =>
                                        void onOpenInEditor(repoPath, file.path)
                                    }
                                >
                                    <SquarePen />
                                    Open in editor
                                </ContextMenuItem>
                                <ContextMenuItem
                                    onClick={() =>
                                        void onRevealInFileManager(
                                            repoPath,
                                            file.path
                                        )
                                    }
                                >
                                    <FolderOpen />
                                    Reveal in file manager
                                </ContextMenuItem>
                            </ContextMenuPopup>
                        )}
                    </ContextMenu>
                </li>
            }
        />
    );
});
