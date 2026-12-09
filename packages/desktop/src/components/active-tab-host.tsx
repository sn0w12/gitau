import { RouterProvider } from "@tanstack/react-router";
import { useSelector } from "@tanstack/react-store";
import { Activity, memo, useEffect, useLayoutEffect } from "react";

import { useAppServices } from "@/contexts/services-context";
import {
    createTabRouter,
    type TabRouter,
} from "@/lib/routing/tab-router-factory";
import { finishTabSwitch } from "@/lib/telemetry/client-telemetry";
import {
    appStore,
    createTabRecord,
    DEFAULT_TAB_NAME,
    openTab,
    selectActiveTab,
    selectTabs,
} from "@/stores/app-store";
import {
    getOrCreateRuntime,
    getRuntime,
    runtimeVersionStore,
} from "@/stores/tab-runtime";

/**
 * Renders every open tab inside an <Activity> boundary: hidden tabs stay
 * mounted so their React state and DOM survive switches, and routers live
 * in the runtime registry so each tab's memory history persists. Always
 * keeps at least one tab.
 */
export function ActiveTabHost() {
    const services = useAppServices();

    useSelector(runtimeVersionStore(), (version) => version);
    const tabs = useSelector(appStore, selectTabs);
    const activeTab = useSelector(appStore, selectActiveTab);
    const activeTabId = activeTab?.tabId ?? null;

    useEffect(() => {
        if (tabs.length === 0) {
            openTab(createTabRecord({ title: DEFAULT_TAB_NAME }));
        }
    }, [tabs.length]);

    // Runtime creation is a side effect: it bumps the registry version
    // store, which must not happen during render.
    useLayoutEffect(() => {
        for (const tab of tabs) {
            const runtime = getOrCreateRuntime(tab);
            runtime.router ??= createTabRouter(
                tab.tabId,
                tab.lastResolvedHref,
                services
            );
        }
    }, [tabs, services]);

    useEffect(() => {
        finishTabSwitch(tabs.length);
    }, [activeTabId, tabs.length]);

    if (!activeTab) return null;

    return (
        <>
            {tabs.map((tab) => (
                <KeptAliveTab
                    key={tab.tabId}
                    router={getRuntime(tab.tabId)?.router ?? null}
                    isActive={tab.tabId === activeTab.tabId}
                />
            ))}
        </>
    );
}

const KeptAliveTab = memo(function KeptAliveTab({
    router,
    isActive,
}: {
    router: TabRouter | null;
    isActive: boolean;
}) {
    // The router may not exist yet right after a tab opens; the layout
    // effect above creates it and re-renders us. Skip until then.
    if (!router) return null;

    return (
        <Activity mode={isActive ? "visible" : "hidden"}>
            <RouterProvider router={router} />
        </Activity>
    );
});
