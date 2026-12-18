import { useHotkey } from "@tanstack/react-hotkeys";
import { useEffect, useState } from "react";

import { Scritto } from "@/components/ui/scritto";
import { useTabId } from "@/contexts/tab-context";
import { useTimeOfDay } from "@/hooks/use-time-of-day";
import type { DiffComparison } from "@/lib/backend/protocol";
import type {
    ListTab,
    RepoStateAction,
    RepoTab,
    RepoView,
} from "@/lib/routing/repo-search";
import { cn } from "@/lib/utils";

import { CommitDiffView } from "../diff/commit-diff-view";
import { ConflictDiffViewer } from "../diff/conflict-diff-viewer";
import { DiffViewer } from "../diff/diff-viewer";
import { CatCurled, CatSitting, CatStretching } from "../icons/cat";
import { CommitGraphView } from "./history/commit-graph-view";
import {
    EmptyHistoryChart,
    HistoryChartView,
} from "./history/history-chart-view";
import { IssuesView } from "./issues/issues-view";
import { PullRequestsView } from "./pulls/pulls-view";
import { ReadmeView } from "./readme/readme-view";

function stripChangeSide(changeId: string): string {
    const separator = changeId.indexOf(":");
    return separator === -1 ? changeId : changeId.slice(separator + 1);
}

function changeComparison(changeId: string): DiffComparison | undefined {
    if (changeId.startsWith("index:")) return "staged";
    if (changeId.startsWith("worktree:")) return "unstaged";
    return undefined;
}

const STROKE_WIDTH = 0.3;

function EmptyState({ label }: { label: string }) {
    const period = useTimeOfDay();

    return (
        <div className="flex size-full flex-col items-center justify-center">
            {period === "morning" && (
                <CatStretching className="size-48" strokeWidth={STROKE_WIDTH} />
            )}
            {period === "day" && (
                <CatSitting className="size-48" strokeWidth={STROKE_WIDTH} />
            )}
            {period === "night" && (
                <CatCurled className="size-48" strokeWidth={STROKE_WIDTH} />
            )}
            <span className="relative -mt-3 inline-block font-display text-4xl whitespace-nowrap">
                Select a <Scritto value={label} />
            </span>
        </div>
    );
}

type MainRepoViewProps = {
    repoId: number;
    tab: RepoTab;
    view: RepoView;
    issuesTab: ListTab;
    pullsTab: ListTab;
    issueLabel: string;
    pullLabel: string;
    generation?: number;
    selectedChangeId: string | null;
    selectedCommitId: string | null;
    selectedStashId: string | null;
    historyVisited: boolean;
    dispatch: React.ActionDispatch<[action: RepoStateAction]>;
};

export function MainRepoView(props: MainRepoViewProps) {
    return <RepoViewBody {...props} />;
}

function RepoViewBody({
    repoId,
    tab,
    view,
    issuesTab,
    pullsTab,
    issueLabel,
    pullLabel,
    generation,
    selectedChangeId,
    selectedCommitId,
    selectedStashId,
    historyVisited,
    dispatch,
}: MainRepoViewProps) {
    const tabId = useTabId();
    useHotkey("Escape", () => dispatch({ type: "CLEAR_SELECTION" }), {
        preventDefault: true,
    });

    if (selectedCommitId && view === "graph") {
        return (
            <CommitDiffView
                repoId={repoId}
                commitId={selectedCommitId}
                tabId={tabId}
                dispatch={dispatch}
            />
        );
    }

    if (selectedStashId && tab === "changes") {
        return (
            <CommitDiffView
                repoId={repoId}
                commitId={selectedStashId}
                tabId={tabId}
                dispatch={dispatch}
            />
        );
    }

    if (selectedChangeId && tab === "changes") {
        if (selectedChangeId.startsWith("conflict:")) {
            return (
                <ConflictDiffViewer
                    repoId={repoId}
                    path={selectedChangeId.slice("conflict:".length)}
                    dispatch={dispatch}
                />
            );
        }
        return (
            <DiffViewer
                repoId={repoId}
                paths={
                    selectedChangeId
                        ? [stripChangeSide(selectedChangeId)]
                        : undefined
                }
                comparison={changeComparison(selectedChangeId)}
                generation={generation}
                tabId={tabId}
                dispatch={dispatch}
            />
        );
    }

    if (view === "readme") {
        if (selectedCommitId && tab === "history") {
            return (
                <CommitDiffView
                    repoId={repoId}
                    commitId={selectedCommitId}
                    tabId={tabId}
                    dispatch={dispatch}
                />
            );
        }
        return <ReadmeView key={repoId} repoId={repoId} />;
    }

    if (view === "graph") {
        return (
            <div className="min-h-0 flex-1">
                <CommitGraphView
                    repoId={repoId}
                    selectedId={selectedCommitId}
                    onSelect={(commitId) =>
                        dispatch({ type: "SET_COMMIT", data: commitId })
                    }
                />
            </div>
        );
    }

    if (view === "issues") {
        return (
            <div className="min-h-0 flex-1">
                <IssuesView
                    repoId={repoId}
                    tab={issuesTab}
                    onTabChange={(next) =>
                        dispatch({ type: "SET_ISSUES_TAB", data: next })
                    }
                    label={issueLabel}
                    onLabelChange={(next) =>
                        dispatch({ type: "SET_ISSUE_LABEL", data: next })
                    }
                />
            </div>
        );
    }

    if (view === "pulls") {
        return (
            <div className="min-h-0 flex-1">
                <PullRequestsView
                    repoId={repoId}
                    tab={pullsTab}
                    onTabChange={(next) =>
                        dispatch({ type: "SET_PULLS_TAB", data: next })
                    }
                    label={pullLabel}
                    onLabelChange={(next) =>
                        dispatch({ type: "SET_PULL_LABEL", data: next })
                    }
                />
            </div>
        );
    }

    return (
        <OverviewView
            repoId={repoId}
            tab={tab}
            selectedChangeId={selectedChangeId}
            selectedCommitId={selectedCommitId}
            selectedStashId={selectedStashId}
            tabId={tabId}
            historyVisited={historyVisited}
            dispatch={dispatch}
        />
    );
}

function OverviewView({
    repoId,
    tab,
    selectedChangeId,
    selectedCommitId,
    selectedStashId,
    tabId,
    historyVisited,
    dispatch,
}: {
    repoId: number;
    tab: RepoTab;
    selectedChangeId: string | null;
    selectedCommitId: string | null;
    selectedStashId: string | null;
    tabId: string;
    historyVisited: boolean;
    dispatch: React.ActionDispatch<[action: RepoStateAction]>;
}) {
    const nothingSelected =
        !selectedChangeId && !selectedCommitId && !selectedStashId;
    return (
        <div className="flex size-full min-h-0 flex-col">
            {historyVisited && (
                <div className={tab === "history" ? "contents" : "hidden"}>
                    <DeferredHistoryChart repoId={repoId} />
                </div>
            )}
            {selectedCommitId && tab === "history" && (
                <CommitDiffView
                    repoId={repoId}
                    commitId={selectedCommitId}
                    tabId={tabId}
                    dispatch={dispatch}
                />
            )}
            {nothingSelected && (
                <div
                    className={cn(
                        "min-h-0 flex-1",
                        tab === "history" &&
                            "pb-[calc(var(--spacing)*18.5-1px)]"
                    )}
                >
                    <EmptyState
                        label={tab === "history" ? "Commit" : "Change"}
                    />
                </div>
            )}
        </div>
    );
}

function DeferredHistoryChart({ repoId }: { repoId: number }) {
    const [ready, setReady] = useState(false);
    useEffect(() => {
        if (typeof window === "undefined") return;
        if ("requestIdleCallback" in window) {
            const id = (
                window as Window & {
                    requestIdleCallback: (
                        cb: () => void,
                        opts?: { timeout: number }
                    ) => number;
                    cancelIdleCallback: (id: number) => void;
                }
            ).requestIdleCallback(() => setReady(true), { timeout: 300 });
            return () => window.cancelIdleCallback(id);
        }
        const frame = requestAnimationFrame(() => setReady(true));
        return () => cancelAnimationFrame(frame);
    }, []);
    if (!ready) {
        return <EmptyHistoryChart />;
    }
    return <HistoryChartView repoId={repoId} />;
}
