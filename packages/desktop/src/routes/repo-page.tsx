import { useParams } from "@tanstack/react-router";
import { useSelector } from "@tanstack/react-store";
import { useEffect, useRef, useState } from "react";

import { BranchSelector } from "@/components/repo/branches/branch-selector";
import { ChangesPanel } from "@/components/repo/changes/changes-panel";
import { HistoryPanel } from "@/components/repo/history/history-panel";
import { RepoViewSwitcher } from "@/components/repo/history/view-switcher";
import { MainRepoView } from "@/components/repo/main-view";
import { RepoFetchButton } from "@/components/repo/sync/fetch-button";
import {
    ResizablePanel,
    ResizablePanelGroup,
    type GroupImperativeHandle,
} from "@/components/ui/resizable";
import { Tabs, TabsContent, TabsList, TabsTab } from "@/components/ui/tabs";
import { useTabId } from "@/contexts/tab-context";
import { repoDisplayName } from "@/hooks/repositories/use-repo-identity";
import { useRepoPageState } from "@/hooks/repositories/use-repo-page-state";
import { useRepoShortcuts } from "@/hooks/repositories/use-repo-shortcuts";
import { useRepository } from "@/hooks/repositories/use-repository-queries";
import { useSettingValue } from "@/hooks/settings/use-setting";
import { BORDER_GRADIENT } from "@/lib/constants";
import { headBranch, cn } from "@/lib/utils";
import { appStore } from "@/stores/app-store";
import { repositoryStore } from "@/stores/repository-store";
import { setSetting } from "@/stores/settings-store";

// Keep these equal to the repoSidebarWidth range in
// crates/tauri/src/settings/schema.rs: the backend clamps saved widths, so a
// mismatch snaps the panel back when the save lands.
const SIDEBAR_MIN_WIDTH_PX = 240;
const SIDEBAR_MAX_WIDTH_PX = 560;

export function RepoPage() {
    const tabId = useTabId();
    const params = useParams({ strict: false });
    const repoId = Number(params.repoId);
    const valid = Number.isInteger(repoId) && repoId > 0;

    const entry = useSelector(repositoryStore, (state) => {
        if (!valid) return undefined;
        for (const candidate of state.entries.values()) {
            if (candidate.repoId === repoId) return candidate;
        }
        return undefined;
    });
    const { snapshot } = useRepository(valid ? repoId : undefined);

    // View, panel, selection, and the issues and pulls list slices live in the
    // query string, so the href a tab was restored with, and the one a back
    // navigation returns to, both reproduce the page.
    const [
        {
            selectedChange,
            selectedCommit,
            selectedStash,
            repoTab,
            view,
            issuesTab,
            pullsTab,
            issueLabel,
            pullLabel,
        },
        dispatch,
    ] = useRepoPageState(repoId);

    // A hidden tab still mounts when kept alive, and the panel it mounts is
    // not cheap (status list, history chart, relative-time elements). Start
    // with the active tab only, then keep a panel once its tab was opened.
    const [visitedTabs, setVisitedTabs] = useState<string[]>(() => [repoTab]);
    if (!visitedTabs.includes(repoTab)) {
        setVisitedTabs([...visitedTabs, repoTab]);
    }
    const tabVisited = (value: string) =>
        value === repoTab || visitedTabs.includes(value);

    const tab = useSelector(appStore, (state) =>
        state.tabs.find((candidate) => candidate.tabId === tabId)
    );

    const name = repoDisplayName(entry?.path ?? tab?.repoPath ?? "");
    const head = snapshot.data?.head;
    const branch = headBranch(head);
    const repoPath = entry?.path ?? tab?.repoPath ?? "";

    const containerRef = useRef<HTMLDivElement>(null);
    useRepoShortcuts({
        repoId: valid ? repoId : undefined,
        repoPath,
        dispatch,
        containerRef,
        enabled: valid && entry !== undefined,
    });

    const sidebarWidth = useSettingValue("repoSidebarWidth");
    const sidebarGroupRef = useRef<GroupImperativeHandle | null>(null);
    // Keeps every open repo tab at the shared sidebar width. Drags in this
    // group write the setting themselves, so this only reacts to other tabs.
    useEffect(() => {
        sidebarGroupRef.current?.setLayout({
            "repo-sidebar": sidebarWidth,
        });
    }, [sidebarWidth]);

    if (!valid || !entry) {
        return (
            <div className="flex h-full items-center justify-center p-6">
                <p className="text-sm text-muted-foreground">
                    Repository not open in this session.
                </p>
            </div>
        );
    }

    return (
        <div ref={containerRef} className="flex size-full max-h-full flex-col">
            <ResizablePanelGroup
                groupRef={sidebarGroupRef}
                onLayoutChanged={(layout, meta) => {
                    if (!meta.isUserInteraction) return;
                    const width = layout["repo-sidebar"];
                    if (typeof width !== "number") return;
                    const rounded = Math.round(width);
                    if (rounded !== sidebarWidth) {
                        setSetting("repoSidebarWidth", rounded);
                    }
                }}
            >
                <ResizablePanel
                    id="repo-sidebar"
                    className="flex h-full min-w-0 flex-col"
                    style={{ overflow: "hidden" }}
                    defaultSize={sidebarWidth}
                    minSize={SIDEBAR_MIN_WIDTH_PX}
                    maxSize={SIDEBAR_MAX_WIDTH_PX}
                >
                    <div
                        className={cn(
                            "ui-selectable flex h-14 flex-row items-center justify-between gap-3 border-b px-2",
                            BORDER_GRADIENT
                        )}
                    >
                        <span className="truncate pt-0.5 font-display text-4xl text-trim-both">
                            {name}
                        </span>
                        <div className="h-full flex-1" />
                    </div>
                    <Tabs
                        className="min-h-0 flex-1 gap-0 border-r"
                        value={repoTab}
                        onValueChange={(value) => {
                            dispatch({ type: "SET_TAB", data: value });
                        }}
                    >
                        <div className="p-0.5">
                            <TabsList className="w-full">
                                <TabsTab value="changes">Changes</TabsTab>
                                <TabsTab value="history">History</TabsTab>
                            </TabsList>
                        </div>
                        <TabsContent
                            className="min-h-0 text-sm"
                            value="changes"
                            keepMounted
                        >
                            {tabVisited("changes") && (
                                <ChangesPanel
                                    repoId={repoId}
                                    branch={branch}
                                    selectedId={selectedChange}
                                    onSelectedChange={(id) => {
                                        dispatch({
                                            type: "SET_CHANGE",
                                            data: id,
                                        });
                                    }}
                                    selectedStashId={selectedStash}
                                    onSelectedStash={(id) => {
                                        dispatch({
                                            type: "SET_STASH",
                                            data: id,
                                        });
                                    }}
                                />
                            )}
                        </TabsContent>
                        <TabsContent
                            className="min-h-0 text-sm"
                            value="history"
                            keepMounted
                        >
                            {tabVisited("history") && (
                                <HistoryPanel
                                    repoId={repoId}
                                    active={repoTab === "history"}
                                    selectedId={selectedCommit}
                                    onSelect={(id) => {
                                        dispatch({
                                            type: "SET_COMMIT",
                                            data: id,
                                        });
                                    }}
                                />
                            )}
                        </TabsContent>
                    </Tabs>
                </ResizablePanel>
                <ResizablePanel
                    id="repo-main"
                    className="min-w-0"
                    style={{ overflow: "hidden" }}
                >
                    <div className="flex size-full min-w-0 flex-col">
                        <div className="flex h-14 min-h-14 items-center">
                            <BranchSelector repoId={repoId} />
                            <RepoFetchButton
                                repoId={repoId}
                                repoPath={repoPath}
                            />
                            <RepoViewSwitcher
                                repoId={repoId}
                                view={view}
                                onView={(next) =>
                                    dispatch({ type: "SET_VIEW", data: next })
                                }
                            />
                            <div className="h-full flex-1 border-b" />
                        </div>
                        <MainRepoView
                            repoId={repoId}
                            tab={repoTab}
                            view={view}
                            issuesTab={issuesTab}
                            pullsTab={pullsTab}
                            issueLabel={issueLabel}
                            pullLabel={pullLabel}
                            generation={snapshot.data?.generation}
                            selectedChangeId={selectedChange}
                            selectedCommitId={selectedCommit}
                            selectedStashId={selectedStash}
                            historyVisited={tabVisited("history")}
                            dispatch={dispatch}
                        />
                    </div>
                </ResizablePanel>
            </ResizablePanelGroup>
        </div>
    );
}
