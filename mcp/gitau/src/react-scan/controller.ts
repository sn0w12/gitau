import type { UiDriver } from "../cdp/actions.ts";

export interface ReactScanOptions {
    enabled?: boolean;
    showToolbar?: boolean;
    trackUnnecessaryRenders?: boolean;
    log?: boolean;
    showFPS?: boolean;
    animationSpeed?: "slow" | "fast" | "off";
}

const UNAVAILABLE =
    "React Scan is not enabled in this instance. Stop and relaunch with reactScan: true.";

export async function reactScanStatus(driver: UiDriver): Promise<unknown> {
    return driver.evaluate(`(() => {
        const api = window.__GITAU_REACT_SCAN__;
        if (!api) {
            return {
                available: false,
                hint: "Stop and relaunch with reactScan: true to enable React Scan.",
            };
        }
        return {
            available: true,
            options: api.summary(),
            toolbar: Boolean(
                document.getElementById("react-scan-toolbar-root")
            ),
        };
    })()`);
}

export async function reactScanFocus(
    driver: UiDriver,
    selector = "body"
): Promise<unknown> {
    return driver.evaluate(`(() => {
        const api = window.__GITAU_REACT_SCAN__;
        if (!api) throw new Error(${JSON.stringify(UNAVAILABLE)});
        return api.focus(${JSON.stringify(selector)});
    })()`);
}

export async function reactScanReport(
    driver: UiDriver,
    limit = 40
): Promise<unknown> {
    return driver.evaluate(`(() => {
        const api = window.__GITAU_REACT_SCAN__;
        if (!api) throw new Error(${JSON.stringify(UNAVAILABLE)});
        return api.report(${Math.max(1, Math.min(limit, 500))});
    })()`);
}

export async function reactScanSet(
    driver: UiDriver,
    options: ReactScanOptions
): Promise<unknown> {
    return driver.evaluate(`(() => {
        const api = window.__GITAU_REACT_SCAN__;
        if (!api) throw new Error(${JSON.stringify(UNAVAILABLE)});
        api.setOptions(${JSON.stringify(options)});
        return {
            options: api.summary(),
            toolbar: Boolean(
                document.getElementById("react-scan-toolbar-root")
            ),
        };
    })()`);
}

export async function reactScanReset(driver: UiDriver): Promise<unknown> {
    return driver.evaluate(`(() => {
        const api = window.__GITAU_REACT_SCAN__;
        if (!api) throw new Error(${JSON.stringify(UNAVAILABLE)});
        api.clearReport();
        api.start();
        return { cleared: true, options: api.summary() };
    })()`);
}
