import { Dnd } from "@gitau/dnd";
import { useSelector } from "@tanstack/react-store";
import {
    CircleDot,
    Component,
    CornerUpRight,
    Download,
    FlaskConical,
    Folder,
    GitPullRequestArrow,
    Inbox,
    Plus,
    Settings,
    SquareArrowOutUpRight,
    User,
} from "lucide-react";
import { motion } from "motion/react";
import type { ComponentType } from "react";
import {
    Fragment,
    memo,
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import { CloneRepoDialog } from "@/components/repo/dialogs/clone-dialog";
import { NewRepoDialog } from "@/components/repo/dialogs/new-repo-dialog";
import { RepoContextMenu } from "@/components/repo/repo-context-menu";
import { useAppCommands } from "@/contexts/app-command-context";
import {
    capabilityAllows,
    useActiveCapabilities,
    useActiveConnection,
    useForgeConnections,
} from "@/hooks/forge/use-forge-account";
import { useForgeUnreadCount } from "@/hooks/forge/use-forge-inbox";
import { useOpenRepository } from "@/hooks/repositories/use-open-repository";
import { useRepoAvatarByPath } from "@/hooks/repositories/use-repo-avatar";
import {
    useRemoteIcon,
    useRemoteRepoInfoByPath,
} from "@/hooks/repositories/use-repository-queries";
import { useSettingValue } from "@/hooks/settings/use-setting";
import { useActiveTabPathname } from "@/hooks/tabs/use-active-tab-pathname";
import { useActiveTabRouter } from "@/hooks/tabs/use-active-tab-router";
import { useInternalLink } from "@/hooks/tabs/use-internal-link";
import { useOpenInNewTab } from "@/hooks/tabs/use-open-in-new-tab";
import {
    EAGER_REPO_COUNT,
    useWarmAfterPaint,
} from "@/hooks/use-warm-after-paint";
import { EASE_SNAPPY } from "@/lib/motion";
import { addExistingRepositoryFromDisk } from "@/lib/repositories/add-repository";
import { isRepoPathname } from "@/lib/routing/active-route";
import { toastError } from "@/lib/toast-error";
import { cn, getTextColor } from "@/lib/utils";
import { fileNewRepository } from "@/lib/workspaces/filing";
import { selectVisibleRepoView } from "@/lib/workspaces/selectors";
import { appStore, selectActiveTab } from "@/stores/app-store";
import { connectionKey, setActiveConnection } from "@/stores/connection-store";
import {
    moveRepo,
    reorderPinnedRepos,
    repositoryStore,
} from "@/stores/repository-store";
import { setSetting } from "@/stores/settings-store";
import { moveWorkspaceMember, workspaceStore } from "@/stores/workspace-store";

import { RepoLabel } from "./repo/repo-label";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Badge } from "./ui/badge";
import {
    ContextMenu,
    ContextMenuItem,
    ContextMenuPopup,
    ContextMenuShortcut,
    ContextMenuTrigger,
} from "./ui/context-menu";
import {
    Menu,
    MenuGroup,
    MenuGroupLabel,
    MenuItem,
    MenuPopup,
    MenuRadioGroup,
    MenuRadioItem,
    MenuSeparator,
    MenuTrigger,
} from "./ui/menu";
import { ScrollArea } from "./ui/scroll-area";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarSeparator,
} from "./ui/sidebar";
import {
    TooltipCreateHandle,
    TooltipPayloadHost,
    TooltipProvider,
    TooltipTrigger,
} from "./ui/tooltip";
import { WorkspaceMenuSub } from "./workspaces/workspace-menu-sub";

const handle = TooltipCreateHandle<ComponentType>();
const ACTIVE_NAV_ITEM_CLASS = "bg-foreground/10 hover:bg-foreground/10";
const inboxPayload = () => {
    return <span>Inbox</span>;
};
const pullRequestsPayload = () => {
    return <span>Pull Requests</span>;
};
const issuesPayload = () => {
    return <span>Issues</span>;
};
const addPayload = () => {
    return <span>Add Repo</span>;
};
const accountPayload = () => {
    return <span>Account</span>;
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
    const capabilities = useActiveCapabilities();
    return (
        <Sidebar variant="inset" collapsible="icon" {...props}>
            <TooltipProvider>
                <SidebarContent className="group-data-[collapsible=icon]:overflow-visible">
                    <SidebarGroup className="gap-1">
                        <InboxSidebarItem
                            disabled={
                                !capabilityAllows(capabilities, "notifications")
                            }
                        />
                        <PullRequestsSidebarItem
                            disabled={
                                !capabilityAllows(capabilities, "pullRequests")
                            }
                        />
                        <IssuesSidebarItem
                            disabled={!capabilityAllows(capabilities, "issues")}
                        />
                    </SidebarGroup>
                    <SidebarSeparator className="data-[orientation=horizontal]:w-auto" />
                    <SidebarGroup className="min-h-0 flex-1 gap-1">
                        <ScrollArea
                            scrollBar={false}
                            fill
                            scrollFade
                            className="-ml-1.5 h-auto w-[calc(100%+0.375rem)]"
                        >
                            <RegisteredRepoButtons />
                        </ScrollArea>
                        <NewRepoButton />
                    </SidebarGroup>
                </SidebarContent>
                <SidebarFooter>
                    <SidebarSeparator className="mx-0 data-[orientation=horizontal]:w-auto" />
                    <AccountButton />
                </SidebarFooter>
                <TooltipPayloadHost handle={handle} side="right" />
            </TooltipProvider>
        </Sidebar>
    );
}

function SidebarNavContextMenu({
    title,
    to,
    disabled = false,
    children,
}: {
    title: string;
    to: "/inbox" | "/pulls" | "/issues";
    disabled?: boolean;
    children: React.ReactElement;
}) {
    const router = useActiveTabRouter();
    const openInNewTab = useOpenInNewTab();

    return (
        <ContextMenu>
            <ContextMenuTrigger render={children} />
            <ContextMenuPopup side="right">
                <ContextMenuItem
                    disabled={disabled}
                    onClick={() => void router?.navigate({ to })}
                >
                    <CornerUpRight />
                    Open
                </ContextMenuItem>
                <ContextMenuItem
                    disabled={disabled}
                    onClick={() => void openInNewTab({ title, href: to })}
                >
                    <SquareArrowOutUpRight />
                    Open in new tab
                </ContextMenuItem>
            </ContextMenuPopup>
        </ContextMenu>
    );
}

/**
 * Sidebar entry for the inbox: navigates to the page and overlays the
 * unread count from the shared notifications cache. The badge lives
 * outside the menu button so the button keeps exactly its icon and
 * label children; it stays hidden while signed out, fully read, or while
 * the provider has no inbox.
 */
function InboxSidebarItem({ disabled = false }: { disabled?: boolean }) {
    const link = useInternalLink();
    const { unread, exact } = useForgeUnreadCount();
    const isActive = useActiveTabPathname() === "/inbox";
    return (
        <SidebarMenuItem>
            <SidebarNavContextMenu
                title="Inbox"
                to="/inbox"
                disabled={disabled}
            >
                <TooltipTrigger
                    handle={handle}
                    payload={inboxPayload}
                    render={
                        <SidebarMenuButton
                            variant="ghost"
                            aria-disabled={disabled || undefined}
                            aria-current={isActive ? "page" : undefined}
                            className={
                                isActive ? ACTIVE_NAV_ITEM_CLASS : undefined
                            }
                            {...(disabled
                                ? {}
                                : link({ title: "Inbox", href: "/inbox" }))}
                        >
                            <Inbox />
                            <span>Inbox</span>
                        </SidebarMenuButton>
                    }
                />
            </SidebarNavContextMenu>
            {!disabled && unread > 0 ? (
                <Badge
                    size="sm"
                    variant="infoFull"
                    className="pointer-events-none absolute top-0 right-0"
                >
                    {unread > 99 ? "99+" : exact ? unread : `${unread}+`}
                </Badge>
            ) : null}
        </SidebarMenuItem>
    );
}

function PullRequestsSidebarItem({ disabled = false }: { disabled?: boolean }) {
    const link = useInternalLink();
    const isActive = useActiveTabPathname() === "/pulls";
    return (
        <SidebarMenuItem>
            <SidebarNavContextMenu
                title="Pull Requests"
                to="/pulls"
                disabled={disabled}
            >
                <TooltipTrigger
                    handle={handle}
                    payload={pullRequestsPayload}
                    render={
                        <SidebarMenuButton
                            variant="ghost"
                            aria-disabled={disabled || undefined}
                            aria-current={isActive ? "page" : undefined}
                            className={
                                isActive ? ACTIVE_NAV_ITEM_CLASS : undefined
                            }
                            {...(disabled
                                ? {}
                                : link({
                                      title: "Pull Requests",
                                      href: "/pulls",
                                  }))}
                        >
                            <GitPullRequestArrow />
                            <span>Pull Requests</span>
                        </SidebarMenuButton>
                    }
                />
            </SidebarNavContextMenu>
        </SidebarMenuItem>
    );
}

function IssuesSidebarItem({ disabled = false }: { disabled?: boolean }) {
    const link = useInternalLink();
    const isActive = useActiveTabPathname() === "/issues";
    return (
        <SidebarMenuItem>
            <SidebarNavContextMenu
                title="Issues"
                to="/issues"
                disabled={disabled}
            >
                <TooltipTrigger
                    handle={handle}
                    payload={issuesPayload}
                    render={
                        <SidebarMenuButton
                            variant="ghost"
                            aria-disabled={disabled || undefined}
                            aria-current={isActive ? "page" : undefined}
                            className={
                                isActive ? ACTIVE_NAV_ITEM_CLASS : undefined
                            }
                            {...(disabled
                                ? {}
                                : link({ title: "Issues", href: "/issues" }))}
                        >
                            <CircleDot />
                            <span>Issues</span>
                        </SidebarMenuButton>
                    }
                />
            </SidebarNavContextMenu>
        </SidebarMenuItem>
    );
}

const RepoButton = memo(function RepoButton({
    repoPath,
    repoId: _repoId,
    index,
    type,
    isSelected,
    warm,
    eager,
}: {
    repoPath: string;
    repoId?: number;
    index: number;
    type: "pinned" | "unpinned";
    isSelected: boolean;
    warm: boolean;
    eager: boolean;
}) {
    const active = eager || warm;
    const avatar = useRepoAvatarByPath(repoPath, active);
    const languageInfo = useRemoteRepoInfoByPath(repoPath, {
        enabled: active && avatar.remotesLoaded && !avatar.icon,
        remoteUrl: avatar.remoteUrl,
    });
    const languageColor = avatar.icon
        ? undefined
        : languageInfo.data?.languages?.[0]?.color || undefined;
    const fallbackTextClass =
        languageColor === undefined
            ? undefined
            : getTextColor(languageColor) === "bright"
              ? "text-light"
              : "text-dark";
    const link = useInternalLink();
    const [hovered, setHovered] = useState(false);
    const repoNamePayload = () => {
        return (
            <RepoLabel
                repo={
                    avatar.owner
                        ? `${avatar.owner}/${avatar.name}`
                        : avatar.name
                }
            />
        );
    };

    return (
        <Dnd.Sortable id={repoPath} index={index} type={type}>
            <SidebarMenuItem>
                <span
                    aria-hidden="true"
                    data-slot="selected-repo-indicator"
                    className="pointer-events-none absolute top-1/2 -left-1.5 -translate-y-1/2"
                >
                    <motion.span
                        className="block w-0.75 rounded-r-full bg-sidebar-primary"
                        initial={false}
                        animate={{
                            height: isSelected ? 16 : hovered ? 6 : 0,
                            opacity: isSelected || hovered ? 1 : 0,
                        }}
                        transition={{ duration: 0.1, ease: EASE_SNAPPY }}
                    />
                </span>
                <RepoContextMenu repoPath={repoPath}>
                    <TooltipTrigger
                        handle={handle}
                        payload={repoNamePayload}
                        render={
                            <SidebarMenuButton
                                variant="secondary"
                                className="relative group-data-[collapsible=icon]:p-0!"
                                aria-label={avatar.name}
                                onPointerEnter={() => setHovered(true)}
                                onPointerLeave={() => setHovered(false)}
                                {...link({
                                    title: avatar.name,
                                    repoPath,
                                })}
                                render={
                                    <Avatar
                                        style={
                                            languageColor
                                                ? {
                                                      backgroundColor:
                                                          languageColor,
                                                  }
                                                : undefined
                                        }
                                    >
                                        <AvatarImage
                                            src={avatar.icon?.dataUrl}
                                            alt={`${avatar.name} icon`}
                                        />
                                        <AvatarFallback
                                            className={cn(
                                                "block size-auto bg-transparent",
                                                fallbackTextClass
                                            )}
                                            render={<div />}
                                        >
                                            {avatar.initial}
                                        </AvatarFallback>
                                    </Avatar>
                                }
                            />
                        }
                    />
                </RepoContextMenu>
            </SidebarMenuItem>
        </Dnd.Sortable>
    );
});

function SidebarGap({ height }: { height: number }) {
    return <div className="shrink-0" style={{ height }} />;
}

function RegisteredRepoButtons() {
    const pinnedRepos = useSettingValue("pinnedRepos");
    const repositoryState = useSelector(repositoryStore, (state) => state);
    const workspaceState = useSelector(workspaceStore, (state) => state);
    const { pinned, unpinned } = useMemo(
        () =>
            selectVisibleRepoView(repositoryState, workspaceState, pinnedRepos),
        [repositoryState, workspaceState, pinnedRepos]
    );
    const activeRepoPath = useSelector(
        appStore,
        (state) => selectActiveTab(state)?.repoPath ?? null
    );
    const pathname = useActiveTabPathname();
    const onRepoRoute = pathname !== null && isRepoPathname(pathname);
    const isSelected = (path: string) =>
        onRepoRoute && activeRepoPath?.toLowerCase() === path.toLowerCase();
    const warm = useWarmAfterPaint();

    return (
        <Dnd.Root
            axis="y"
            bounds="group"
            onDragEnd={(event) => {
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
            }}
            render={<div className="flex flex-col pl-1.5" />}
        >
            <Dnd.SortableGroup
                accept="pinned"
                axis="y"
                id="sidebar-pinned"
                render={
                    <div
                        className="flex flex-col gap-1 empty:hidden"
                        data-slot="pinned-repo-list"
                    />
                }
            >
                {({ placeholderIndex, source }) => (
                    <>
                        {pinned.map((entry, index) => (
                            <Fragment key={entry.path}>
                                {placeholderIndex === index ? (
                                    <SidebarGap
                                        height={source?.rect.height ?? 32}
                                    />
                                ) : null}
                                <RepoButton
                                    eager={index < EAGER_REPO_COUNT}
                                    index={index}
                                    isSelected={isSelected(entry.path)}
                                    repoId={entry.repoId}
                                    repoPath={entry.path}
                                    type="pinned"
                                    warm={warm}
                                />
                            </Fragment>
                        ))}
                        {placeholderIndex === pinned.length ? (
                            <SidebarGap height={source?.rect.height ?? 32} />
                        ) : null}
                    </>
                )}
            </Dnd.SortableGroup>
            {pinned.length > 0 && unpinned.length > 0 ? (
                <SidebarSeparator className="my-1 data-[orientation=horizontal]:w-auto" />
            ) : null}
            <Dnd.SortableGroup
                accept="unpinned"
                axis="y"
                id="sidebar-unpinned"
                render={
                    <div
                        className="flex flex-col gap-1"
                        data-slot="repo-list"
                    />
                }
            >
                {({ placeholderIndex, source }) => (
                    <>
                        {unpinned.map((entry, index) => (
                            <Fragment key={entry.path}>
                                {placeholderIndex === index ? (
                                    <SidebarGap
                                        height={source?.rect.height ?? 32}
                                    />
                                ) : null}
                                <RepoButton
                                    eager={
                                        pinned.length + index < EAGER_REPO_COUNT
                                    }
                                    index={index}
                                    isSelected={isSelected(entry.path)}
                                    repoId={entry.repoId}
                                    repoPath={entry.path}
                                    type="unpinned"
                                    warm={warm}
                                />
                            </Fragment>
                        ))}
                        {placeholderIndex === unpinned.length ? (
                            <SidebarGap height={source?.rect.height ?? 32} />
                        ) : null}
                    </>
                )}
            </Dnd.SortableGroup>
        </Dnd.Root>
    );
}

function NewRepoButton() {
    const openRepo = useOpenRepository();
    const [dialog, setDialog] = useState<null | "new" | "clone">(null);
    const { register } = useAppCommands();

    const addExisting = useCallback(async () => {
        const outcome = await addExistingRepositoryFromDisk();
        switch (outcome.status) {
            case "cancelled":
                return;
            case "failed":
                toastError("Could not open repository", outcome.error);
                return;
            case "added":
                await openRepo(outcome.repo.repoPath);
        }
    }, [openRepo]);

    useEffect(() => {
        const disposeNew = register("newRepository", () => setDialog("new"));
        const disposeAdd = register("addRepository", addExisting);
        const disposeClone = register("cloneRepository", () =>
            setDialog("clone")
        );
        return () => {
            disposeNew();
            disposeAdd();
            disposeClone();
        };
    }, [addExisting, register]);

    return (
        <SidebarMenuItem>
            <Menu>
                <MenuTrigger>
                    <TooltipTrigger
                        handle={handle}
                        payload={addPayload}
                        render={
                            <SidebarMenuButton variant="secondary">
                                <Plus />
                                <span>Add Repo</span>
                            </SidebarMenuButton>
                        }
                    />
                </MenuTrigger>
                <MenuPopup side="right">
                    <MenuGroup>
                        <MenuItem onClick={() => setDialog("new")}>
                            <Plus />
                            New
                        </MenuItem>
                        <MenuItem onClick={() => void addExisting()}>
                            <Folder />
                            Existing
                        </MenuItem>
                        <MenuItem onClick={() => setDialog("clone")}>
                            <Download />
                            Clone
                        </MenuItem>
                    </MenuGroup>
                </MenuPopup>
            </Menu>
            <NewRepoDialog
                open={dialog === "new"}
                onClose={() => setDialog(null)}
                onCreated={(repoPath) => {
                    setDialog(null);
                    fileNewRepository(repoPath);
                    void openRepo(repoPath);
                }}
            />
            <CloneRepoDialog
                open={dialog === "clone"}
                onClose={() => setDialog(null)}
                onCloned={(repoPath) => {
                    setDialog(null);
                    fileNewRepository(repoPath);
                    void openRepo(repoPath);
                }}
            />
        </SidebarMenuItem>
    );
}

/**
 * Picks which connection the account-scoped pages follow. Hidden for a
 * single connection, where the choice is not a choice.
 */
function ConnectionMenuGroup() {
    const connections = useForgeConnections();
    const connection = useActiveConnection();
    const list = connections.data ?? [];
    if (list.length <= 1) return null;
    const activeKey = connection
        ? connectionKey(connection.provider, connection.host)
        : "";
    return (
        <>
            <MenuGroup>
                <MenuGroupLabel>Connection</MenuGroupLabel>
                <MenuRadioGroup value={activeKey}>
                    {list.map((entry) => {
                        const key = connectionKey(entry.provider, entry.host);
                        return (
                            <MenuRadioItem
                                key={key}
                                value={key}
                                onClick={() =>
                                    setActiveConnection(
                                        entry.provider,
                                        entry.host
                                    )
                                }
                            >
                                {entry.account.login}
                                <span className="text-muted-foreground">
                                    {entry.host}
                                </span>
                            </MenuRadioItem>
                        );
                    })}
                </MenuRadioGroup>
            </MenuGroup>
            <MenuSeparator />
        </>
    );
}

function AccountButton() {
    const router = useActiveTabRouter();
    const connection = useActiveConnection();
    const profile = connection?.account;

    // Resolve through the icon pipeline so the avatar is a cached data URL
    // rather than a webview network load.
    const avatar = useRemoteIcon(
        profile && connection
            ? `https://${connection.host}/${profile.login}`
            : undefined
    );

    return (
        <SidebarMenuItem>
            <Menu>
                <MenuTrigger>
                    <TooltipTrigger
                        handle={handle}
                        payload={accountPayload}
                        render={
                            <SidebarMenuButton
                                variant="secondary"
                                aria-label="account"
                                className="relative group-data-[collapsible=icon]:p-0!"
                                render={
                                    <Avatar className="size-full">
                                        <AvatarImage
                                            src={avatar.data?.dataUrl}
                                        />
                                        <AvatarFallback>
                                            <User />
                                        </AvatarFallback>
                                    </Avatar>
                                }
                            />
                        }
                    />
                </MenuTrigger>
                <MenuPopup side="right" align="end">
                    <ConnectionMenuGroup />
                    <MenuGroup>
                        <WorkspaceMenuSub />
                    </MenuGroup>
                    <MenuSeparator />
                    <MenuGroup>
                        <MenuItem
                            onClick={() =>
                                void router?.navigate({ to: "/account" })
                            }
                        >
                            <User />
                            Account
                        </MenuItem>
                        <MenuItem
                            onClick={() =>
                                void router?.navigate({ to: "/settings" })
                            }
                        >
                            <Settings />
                            Settings
                            <ContextMenuShortcut shortcut="goToSettings" />
                        </MenuItem>
                        {import.meta.env.DEV ? (
                            <>
                                <MenuItem
                                    onClick={() =>
                                        void router?.navigate({ to: "/dev" })
                                    }
                                >
                                    <FlaskConical />
                                    Dev playground
                                </MenuItem>
                                <MenuItem
                                    onClick={() =>
                                        void router?.navigate({ to: "/dev/ui" })
                                    }
                                >
                                    <Component />
                                    UI components
                                </MenuItem>
                            </>
                        ) : null}
                    </MenuGroup>
                </MenuPopup>
            </Menu>
        </SidebarMenuItem>
    );
}
