import {
    createRootRoute,
    createRoute,
    lazyRouteComponent,
    Outlet,
    redirect,
} from "@tanstack/react-router";
import type { ComponentType } from "react";

import { resolveTitleBadge } from "@/components/titlebar/title-badge-registry";
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from "@/components/ui/empty";
import { TabContext } from "@/contexts/tab-context";
import { repoDisplayName } from "@/hooks/repositories/use-repo-identity";
import { usePageTiming } from "@/hooks/telemetry/use-page-timing";
import {
    remotesQuery,
    snapshotQuery,
    statusQuery,
} from "@/lib/backend/queries/repository-queries";
import { getAppRuntime } from "@/lib/bootstrap/app-runtime";
import { openRepositoryByPath } from "@/lib/repositories/open-repository";
import { validateRepoSearch } from "@/lib/routing/repo-search";
import { RepoPage } from "@/routes/repo-page";
import { associateTabWithRepoPath, setTabTitle } from "@/stores/app-store";
import { getEntryByRepoId } from "@/stores/repository-store";

import { HomePage } from "./home-page";
import { SettingsPage as SettingsPageComponent } from "./settings-page";

function timedPage<P extends object>(name: string, Page: ComponentType<P>) {
    function TimedPage(props: P) {
        usePageTiming(name);
        return <Page {...props} />;
    }
    return TimedPage;
}

const SettingsPage = timedPage("settings", SettingsPageComponent);
const AccountPage = timedPage(
    "account",
    lazyRouteComponent(() => import("@/routes/account-page"), "AccountPage")
);
const InboxPage = timedPage(
    "inbox",
    lazyRouteComponent(() => import("@/routes/inbox-page"), "InboxPage")
);
const IssuesPage = timedPage(
    "issues",
    lazyRouteComponent(() => import("@/routes/issues-page"), "IssuesPage")
);
const PullsPage = timedPage(
    "pulls",
    lazyRouteComponent(() => import("@/routes/pulls-page"), "PullsPage")
);
const IssuePage = timedPage(
    "issue",
    lazyRouteComponent(() => import("./repo/issue"), "IssuePage")
);
const PullRequestPage = timedPage(
    "pull",
    lazyRouteComponent(() => import("./repo/pull"), "PullRequestPage")
);

/**
 * Fresh route-tree instances per call: routers mutate their route nodes
 * internally, so trees are never shared between live routers.
 *
 * Route loaders write each tab's title/badge into the app store, so restored
 * tabs hydrate before first paint; badges then self-feed via react-query,
 * keeping inactive tabs' titles live without mounting the page.
 */
export function createTabRouteTree(options: { tabId?: string } = {}) {
    const tabId = options.tabId ?? null;

    const rootRoute = createRootRoute({
        component: () => (
            <TabContext.Provider value={tabId}>
                <Outlet />
            </TabContext.Provider>
        ),
        notFoundComponent: () => (
            <div className="size-full">
                <Empty>
                    <EmptyHeader>
                        <EmptyTitle>Not Found</EmptyTitle>
                        <EmptyDescription>
                            This page was not found
                        </EmptyDescription>
                    </EmptyHeader>
                </Empty>
            </div>
        ),
    });

    const applyTitle = (title: string, badgeKey?: string) => {
        // Trees built without a tab id belong to non-tab routers.
        if (tabId === null) return;
        setTabTitle(tabId, title, resolveTitleBadge(badgeKey));
    };

    const homeRoute = createRoute({
        getParentRoute: () => rootRoute,
        path: "/",
        component: timedPage("home", HomePage),
        loader: () => applyTitle("Home"),
    });

    const settingsRoute = createRoute({
        getParentRoute: () => rootRoute,
        path: "/settings",
        component: SettingsPage,
        loader: () => applyTitle("Settings"),
    });

    const accountRoute = createRoute({
        getParentRoute: () => rootRoute,
        path: "/account",
        component: AccountPage,
        loader: () => applyTitle("Account"),
    });

    const inboxRoute = createRoute({
        getParentRoute: () => rootRoute,
        path: "/inbox",
        component: InboxPage,
        loader: () => applyTitle("Inbox"),
    });

    const issuesRoute = createRoute({
        getParentRoute: () => rootRoute,
        path: "/issues",
        component: IssuesPage,
        loader: () => applyTitle("Issues"),
    });

    const pullsRoute = createRoute({
        getParentRoute: () => rootRoute,
        path: "/pulls",
        component: PullsPage,
        loader: () => applyTitle("Pull Requests"),
    });

    // Playground for mocking features; never shipped to release builds.
    const devRoute = import.meta.env.DEV
        ? createRoute({
              getParentRoute: () => rootRoute,
              path: "/dev",
              component: timedPage(
                  "dev",
                  lazyRouteComponent(
                      () => import("@/routes/dev-page"),
                      "DevPage"
                  )
              ),
              loader: () => applyTitle("Dev"),
          })
        : null;

    const devUiRoute = import.meta.env.DEV
        ? createRoute({
              getParentRoute: () => rootRoute,
              path: "/dev/ui",
              component: timedPage(
                  "dev-ui",
                  lazyRouteComponent(
                      () => import("@/routes/dev-ui-page"),
                      "DevUiPage"
                  )
              ),
              loader: () => applyTitle("UI components"),
          })
        : null;

    const repoRoute = createRoute({
        getParentRoute: () => rootRoute,
        path: "/repo/$repoId",
        component: timedPage("repo", RepoPage),
        validateSearch: validateRepoSearch,
        loader: async ({ params }) => {
            const routeId = Number(params.repoId);
            if (!Number.isInteger(routeId) || routeId <= 0) return;

            const known = getEntryByRepoId(routeId);
            const path = known?.path;
            const displayName = path ? repoDisplayName(path) : "Repository";
            applyTitle(displayName, path ? "repo" : undefined);

            // Guarantee the backend binding: page + badge queries need a
            // process-local id to fetch anything.
            let boundId = known?.repoId;
            if (boundId === undefined && path) {
                const result = await openRepositoryByPath(path);
                if (result.status === "failed") return;
                boundId = result.repoId;
            }
            if (boundId === undefined) return;

            // A restored href can embed a previous process-local id; send
            // the router to this session's real one. `search: true` carries
            // the page state across, or the rewrite drops the view and
            // selection the tab was restored with.
            if (boundId !== routeId) {
                throw redirect({
                    to: "/repo/$repoId",
                    params: { repoId: String(boundId) },
                    search: true,
                    replace: true,
                });
            }

            // Showing a repo page is what binds the tab to its repo, the same
            // way opening one from the sidebar does. Without it a restored tab
            // or a deep link shows a repo the sidebar cannot mark as selected.
            if (tabId !== null && path !== undefined) {
                associateTabWithRepoPath(tabId, path);
            }

            // Warm the queries the badge and page both read. Status starts
            // here too: the backend warms it on open, so the first changes
            // panel paint hits the cache.
            const { backend, queryClient } = getAppRuntime();
            void queryClient.prefetchQuery(snapshotQuery({ backend }, boundId));
            void queryClient.prefetchQuery(remotesQuery({ backend }, boundId));
            void queryClient.prefetchQuery(statusQuery({ backend }, boundId));
        },
    });

    const repoIssueRoute = createRoute({
        getParentRoute: () => rootRoute,
        path: "/repo/$repoId/issue/$issueId",
        component: IssuePage,
        loader: ({ params }) => {
            applyTitle("Issue", "issue");
            if (tabId === null) return;
            const path = getEntryByRepoId(Number(params.repoId))?.path;
            if (path !== undefined) {
                associateTabWithRepoPath(tabId, path);
            }
        },
    });

    const repoPullRoute = createRoute({
        getParentRoute: () => rootRoute,
        path: "/repo/$repoId/pull/$pullId",
        component: PullRequestPage,
        loader: ({ params }) => {
            applyTitle("Pull request", "pull-request");
            if (tabId === null) return;
            const path = getEntryByRepoId(Number(params.repoId))?.path;
            if (path !== undefined) {
                associateTabWithRepoPath(tabId, path);
            }
        },
    });

    return rootRoute.addChildren([
        homeRoute,
        settingsRoute,
        accountRoute,
        inboxRoute,
        issuesRoute,
        pullsRoute,
        ...(devRoute ? [devRoute] : []),
        ...(devUiRoute ? [devUiRoute] : []),
        repoRoute,
        repoIssueRoute,
        repoPullRoute,
    ]);
}
