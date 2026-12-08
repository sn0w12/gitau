import { useQueries } from "@tanstack/react-query";

import { useAppServices } from "@/contexts/services-context";
import { remotesByPathQuery } from "@/lib/backend/queries/repository-queries";

import { useRemotes, useRemotesByPath } from "./use-repository-queries";

export interface RepoIdentity {
    name: string;
    owner: string | undefined;
    initial: string;
    remoteUrl: string | undefined;
    remotesLoaded: boolean;
}

export function repoDisplayName(repoPath: string): string {
    const trimmed = repoPath.replace(/[\\/]+$/, "");
    const segment = trimmed.split(/[\\/]/).pop() ?? "";
    return segment || "repo";
}

export function ownerFromRemote(
    remote: string | undefined
): string | undefined {
    if (!remote) return undefined;

    const withoutSuffix = remote.trim().replace(/\.git$/, "");

    if (withoutSuffix.includes("://")) {
        const afterScheme = withoutSuffix.split("://")[1] ?? "";
        const hostEnd = afterScheme.indexOf("/");
        if (hostEnd === -1) return undefined;
        return afterScheme.slice(hostEnd + 1).split("/")[0] || undefined;
    }

    // scp-like: git@host:owner/repo
    if (withoutSuffix.includes("@") && withoutSuffix.includes(":")) {
        const afterColon = withoutSuffix.split(":").pop() ?? "";
        return afterColon.split("/")[0] || undefined;
    }

    return undefined;
}

export function formatRepoLabel(identity: {
    name: string;
    owner: string | undefined;
}): string {
    return identity.owner
        ? `${identity.owner}/${identity.name}`
        : identity.name;
}

export function useRepoIdentity(
    repoId: number | undefined,
    repoPath: string
): RepoIdentity {
    const remotes = useRemotes(repoId);
    return identityFromRemotes(repoPath, remotes.data, remotes.isFetched);
}

export function useRepoIdentityByPath(
    repoPath: string,
    enabled = true
): RepoIdentity {
    const remotes = useRemotesByPath(enabled ? repoPath : undefined);
    return identityFromRemotes(repoPath, remotes.data, remotes.isFetched);
}

function originUrl(
    remotes: ReadonlyArray<{ name: string; url?: string }> | undefined
): string | undefined {
    return (
        remotes?.find((remote) => remote.name === "origin")?.url ??
        remotes?.[0]?.url
    );
}

function identityFromRemotes(
    repoPath: string,
    remotes: ReadonlyArray<{ name: string; url?: string }> | undefined,
    remotesLoaded: boolean
): RepoIdentity {
    const name = repoDisplayName(repoPath);
    const remoteUrl = originUrl(remotes);
    return {
        name,
        owner: ownerFromRemote(remoteUrl),
        initial: (name.charAt(0) || "R").toUpperCase(),
        remoteUrl,
        remotesLoaded,
    };
}

export interface RepoOwnerInput {
    path: string;
}

// Per-repo hooks cannot be called from a map during render (hook-count
// violation), so lists aggregate identity lookups through one useQueries call.
// The path key is shared with the sidebar and home page, so opening the
// palette reuses remotes those surfaces already fetched.
export function useRepoIdentities(
    repos: ReadonlyArray<RepoOwnerInput>,
    enabled = true
): Map<string, string | undefined> {
    const { backend } = useAppServices();
    const results = useQueries({
        queries: repos.map((repo) => ({
            ...remotesByPathQuery({ backend }, repo.path),
            enabled: enabled && !!repo.path,
        })),
    });

    const owners = new Map<string, string | undefined>();
    for (const [index, repo] of repos.entries()) {
        const entry = results[index]?.data;
        owners.set(repo.path, ownerFromRemote(originUrl(entry)));
    }
    return owners;
}
