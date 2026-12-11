import type { CachedIcon } from "@/lib/backend/protocol";

import { useRepoIcon, useRepoIconByPath } from "./use-repo-icon";
import { useRepoIdentity, useRepoIdentityByPath } from "./use-repo-identity";

export interface RepoAvatarInfo {
    name: string;
    owner: string | undefined;
    initial: string;
    remoteUrl: string | undefined;
    remotesLoaded: boolean;
    icon: CachedIcon | null | undefined;
}

/** Composition of the identity hook (owner/name) and the repo icon hook. */
export function useRepoAvatar(
    repoId: number | undefined,
    repoPath: string
): RepoAvatarInfo {
    const identity = useRepoIdentity(repoId, repoPath);
    const icon = useRepoIcon(repoId);

    return {
        name: identity.name,
        owner: identity.owner,
        initial: identity.initial,
        remoteUrl: identity.remoteUrl,
        remotesLoaded: identity.remotesLoaded,
        icon: icon.data,
    };
}

/**
 * Like `useRepoAvatar` but addressed by the durable path, so icons and
 * owner labels survive closing a repo's last tab. The icon lookup waits for
 * remotes so it can hand the origin URL to the backend instead of a second
 * remote read.
 */
export function useRepoAvatarByPath(
    repoPath: string,
    enabled = true
): RepoAvatarInfo {
    const identity = useRepoIdentityByPath(repoPath, enabled);
    const icon = useRepoIconByPath(
        repoPath,
        identity.remoteUrl,
        enabled && identity.remotesLoaded
    );

    return {
        name: identity.name,
        owner: identity.owner,
        initial: identity.initial,
        remoteUrl: identity.remoteUrl,
        remotesLoaded: identity.remotesLoaded,
        icon: icon.data,
    };
}
