import { Dnd } from "@gitau/dnd";
import type { DragEndEvent } from "@gitau/dnd";
import { useSelector } from "@tanstack/react-store";
import { GitFork, Star } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";

import { RepoContextMenu } from "@/components/repo/repo-context-menu";
import { RepoLabel } from "@/components/repo/repo-label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Frame, FrameFooter, FramePanel } from "@/components/ui/frame";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { useRepoAvatarByPath } from "@/hooks/repositories/use-repo-avatar";
import { useRemoteRepoInfoByPath } from "@/hooks/repositories/use-repository-queries";
import { useSettingValue } from "@/hooks/settings/use-setting";
import { useInternalLink } from "@/hooks/tabs/use-internal-link";
import {
    EAGER_REPO_COUNT,
    useWarmAfterPaint,
} from "@/hooks/use-warm-after-paint";
import type { LanguageShare } from "@/lib/backend/protocol";
import { selectVisibleRepoView } from "@/lib/workspaces/selectors";
import type { RepositoryEntry } from "@/stores/repository-store";
import {
    moveRepo,
    reorderPinnedRepos,
    repositoryStore,
} from "@/stores/repository-store";
import { setSetting } from "@/stores/settings-store";
import { moveWorkspaceMember, workspaceStore } from "@/stores/workspace-store";

const REPO_GAP_HEIGHT = 120;

/**
 * Mounts the first screenful of cards so the first frame does not pay for the
 * whole grid, then raises the limit once the browser is idle.
 */
function useProgressiveLimit(total: number): number {
    const [limit, setLimit] = useState(() => Math.min(total, EAGER_REPO_COUNT));

    useEffect(() => {
        if (limit >= total) return;
        if ("requestIdleCallback" in window) {
            const id = window.requestIdleCallback(() => setLimit(total), {
                timeout: 300,
            });
            return () => window.cancelIdleCallback(id);
        }
        const frame = requestAnimationFrame(() =>
            setLimit((current) => Math.max(current, total))
        );
        return () => cancelAnimationFrame(frame);
    }, [limit, total]);

    return limit;
}

export function HomePage() {
    const pinnedRepos = useSettingValue("pinnedRepos");
    const repositoryState = useSelector(repositoryStore, (state) => state);
    const workspaceState = useSelector(workspaceStore, (state) => state);
    const { pinned, unpinned } = useMemo(
        () =>
            selectVisibleRepoView(repositoryState, workspaceState, pinnedRepos),
        [repositoryState, workspaceState, pinnedRepos]
    );
    const limit = useProgressiveLimit(pinned.length + unpinned.length);
    const warm = useWarmAfterPaint();
    const shownPinned = pinned.slice(0, limit);
    const shownUnpinned = unpinned.slice(0, Math.max(0, limit - pinned.length));

    const handleDragEnd = (event: DragEndEvent) => {
        if (event.canceled || event.target === null) return;
        const repoPath = String(event.source.id);
        if (event.source.type === "pinned") {
            const next = reorderPinnedRepos(
                pinnedRepos,
                repositoryStore.state,
                repoPath,
                event.target.index
            );
            if (next) setSetting("pinnedRepos", next);
            return;
        }
        if (event.source.type !== "unpinned") return;
        if (workspaceState.activeWorkspaceId) {
            moveWorkspaceMember(
                workspaceState.activeWorkspaceId,
                repoPath,
                event.target.index,
                pinnedRepos
            );
        } else {
            moveRepo(repoPath, event.target.index, pinnedRepos);
        }
    };

    return (
        <ScrollArea className="size-full">
            <div className="flex size-full p-2">
                <div className="w-full space-y-2">
                    <h1 className="ui-selectable w-full pt-6 pb-2 text-center font-heading text-8xl font-semibold tracking-tight">
                        GITAU
                    </h1>
                    <Dnd.Root
                        autoScroll={false}
                        onDragEnd={handleDragEnd}
                        render={<div className="contents" />}
                    >
                        <div className="grid auto-rows-[9rem] grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                            <Dnd.SortableGroup
                                accept="pinned"
                                axis="grid"
                                className="contents"
                                id="home-pinned"
                            >
                                {({ placeholderIndex, source }) => (
                                    <>
                                        {shownPinned.map((entry, index) => (
                                            <Fragment key={entry.path}>
                                                {placeholderIndex === index ? (
                                                    <HomeGap
                                                        height={
                                                            source?.rect
                                                                .height ??
                                                            REPO_GAP_HEIGHT
                                                        }
                                                    />
                                                ) : null}
                                                <RepoCard
                                                    eager={
                                                        index < EAGER_REPO_COUNT
                                                    }
                                                    index={index}
                                                    repo={entry}
                                                    type="pinned"
                                                    warm={warm}
                                                />
                                            </Fragment>
                                        ))}
                                        {placeholderIndex ===
                                        shownPinned.length ? (
                                            <HomeGap
                                                height={
                                                    source?.rect.height ??
                                                    REPO_GAP_HEIGHT
                                                }
                                            />
                                        ) : null}
                                    </>
                                )}
                            </Dnd.SortableGroup>
                            <Dnd.SortableGroup
                                accept="unpinned"
                                axis="grid"
                                className="contents"
                                id="home-unpinned"
                            >
                                {({ placeholderIndex, source }) => (
                                    <>
                                        {shownUnpinned.map((entry, index) => (
                                            <Fragment key={entry.path}>
                                                {placeholderIndex === index ? (
                                                    <HomeGap
                                                        height={
                                                            source?.rect
                                                                .height ??
                                                            REPO_GAP_HEIGHT
                                                        }
                                                    />
                                                ) : null}
                                                <RepoCard
                                                    eager={
                                                        pinned.length + index <
                                                        EAGER_REPO_COUNT
                                                    }
                                                    index={index}
                                                    repo={entry}
                                                    type="unpinned"
                                                    warm={warm}
                                                />
                                            </Fragment>
                                        ))}
                                        {placeholderIndex ===
                                        shownUnpinned.length ? (
                                            <HomeGap
                                                height={
                                                    source?.rect.height ??
                                                    REPO_GAP_HEIGHT
                                                }
                                            />
                                        ) : null}
                                    </>
                                )}
                            </Dnd.SortableGroup>
                        </div>
                    </Dnd.Root>
                </div>
            </div>
        </ScrollArea>
    );
}

function HomeGap({ height }: { height: number }) {
    return <div aria-hidden style={{ height }} />;
}

function RepoCard({
    repo,
    index,
    type,
    warm,
    eager,
}: {
    repo: RepositoryEntry;
    index: number;
    type: "pinned" | "unpinned";
    warm: boolean;
    eager: boolean;
}) {
    const active = eager || warm;
    const avatar = useRepoAvatarByPath(repo.path, active);
    const link = useInternalLink();
    const infoQuery = useRemoteRepoInfoByPath(repo.path, {
        enabled: active && avatar.remotesLoaded,
        remoteUrl: avatar.remoteUrl,
    });
    const info = infoQuery.data ?? {};
    const description = info?.description;
    const stars = info?.stars ?? undefined;
    const forks = info?.forks ?? undefined;
    const languages = info?.languages ?? [];

    return (
        <RepoContextMenu repoPath={repo.path} side="bottom">
            <Dnd.Sortable
                className="h-full"
                id={repo.path}
                index={index}
                type={type}
            >
                <Frame
                    className="group grid h-full cursor-pointer grid-rows-[1fr_auto] text-sm"
                    {...link({ title: avatar.name, repoPath: repo.path })}
                >
                    <FramePanel className="p-3">
                        <div className="flex items-center gap-1">
                            <Avatar className="size-6 rounded-lg">
                                <AvatarImage
                                    src={avatar.icon?.dataUrl}
                                    alt={`${avatar.name} icon`}
                                />
                                <AvatarFallback>
                                    {avatar.initial}
                                </AvatarFallback>
                            </Avatar>
                            <RepoLabel
                                className="gap-0 group-hover:underline"
                                repo={
                                    avatar.owner
                                        ? `${avatar.owner}/${avatar.name}`
                                        : avatar.name
                                }
                            />
                        </div>
                        {description && (
                            <p className="line-clamp-2 pt-0.5">{description}</p>
                        )}
                    </FramePanel>
                    {(stars !== undefined ||
                        forks !== undefined ||
                        languages.length > 0) && (
                        <FrameFooter className="flex items-center gap-1.5 px-2 py-1 font-mono [&_svg:not([class*='size-'])]:size-4">
                            {stars !== undefined && (
                                <span className="flex items-center gap-0.5">
                                    <Star />
                                    {stars}
                                </span>
                            )}
                            {forks !== undefined && (
                                <span className="flex items-center gap-0.5">
                                    <GitFork />
                                    {forks}
                                </span>
                            )}
                            {languages.length > 0 && (
                                <LanguageBar items={languages} />
                            )}
                        </FrameFooter>
                    )}
                </Frame>
            </Dnd.Sortable>
        </RepoContextMenu>
    );
}

function LanguageBar({ items }: { items: LanguageShare[] }) {
    return (
        <div className="ml-auto flex max-w-52 min-w-0 flex-1 flex-col gap-1">
            <Tooltip>
                <TooltipTrigger delay={300}>
                    <div className="flex h-1.5 gap-px overflow-hidden rounded-full">
                        {items.map((item) => (
                            <span
                                key={item.language}
                                className="h-full"
                                style={{
                                    width: `${item.percent}%`,
                                    backgroundColor:
                                        item.color || "var(--muted-foreground)",
                                }}
                            />
                        ))}
                    </div>
                </TooltipTrigger>
                <TooltipContent className="flex gap-1">
                    {items.map((item) => (
                        <span
                            key={item.language}
                            className="flex items-center justify-between gap-4"
                        >
                            <div className="flex items-center gap-1">
                                <div
                                    className="size-2 rounded-full"
                                    style={{
                                        backgroundColor:
                                            item.color ||
                                            "var(--muted-foreground)",
                                    }}
                                />
                                {item.language}
                            </div>
                            <span className="font-mono">{item.percent}%</span>
                        </span>
                    ))}
                </TooltipContent>
            </Tooltip>
        </div>
    );
}
