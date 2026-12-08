// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useRepoAvatarByPath } from "@/hooks/repositories/use-repo-avatar";

const { fakeBackend, remoteCalls, iconCalls } = vi.hoisted(() => {
    const remoteCalls: string[] = [];
    const iconCalls: { path: string; remoteUrl?: string }[] = [];
    const fakeBackend = {
        remotes: {
            listByPath: async (path: string) => {
                remoteCalls.push(path);
                return {
                    ok: true as const,
                    value: [
                        {
                            name: "origin",
                            url: "https://github.com/octo/alpha.git",
                        },
                    ],
                };
            },
        },
        icons: {
            byPath: async (path: string, remoteUrl?: string) => {
                iconCalls.push({ path, remoteUrl });
                return { ok: true as const, value: null };
            },
        },
    };
    return { fakeBackend, remoteCalls, iconCalls };
});

vi.mock("@/contexts/services-context", () => ({
    useAppServices: () => ({ backend: fakeBackend }),
}));

function Harness({ enabled }: { enabled: boolean }) {
    const avatar = useRepoAvatarByPath("C:\\repos\\alpha", enabled);
    useEffect(() => {
        void avatar;
    });
    return null;
}

function renderWithClient(enabled: boolean) {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <Harness enabled={enabled} />
        </QueryClientProvider>
    );
}

describe("useRepoAvatarByPath", () => {
    beforeEach(() => {
        remoteCalls.length = 0;
        iconCalls.length = 0;
    });
    afterEach(() => {
        cleanup();
    });

    it("stays idle until the row is warmed", async () => {
        const view = renderWithClient(false);
        await Promise.resolve();
        expect(remoteCalls).toHaveLength(0);
        expect(iconCalls).toHaveLength(0);
        view.unmount();
    });

    it("reads remotes once and hands the origin URL to the icon lookup", async () => {
        const view = renderWithClient(true);
        await waitFor(() => expect(iconCalls).toHaveLength(1));
        expect(remoteCalls).toHaveLength(1);
        expect(iconCalls[0]).toEqual({
            path: "C:\\repos\\alpha",
            remoteUrl: "https://github.com/octo/alpha.git",
        });
        view.unmount();
    });
});
