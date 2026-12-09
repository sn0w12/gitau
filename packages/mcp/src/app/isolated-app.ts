import type { ChildProcess } from "node:child_process";
import {
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import type { WriteStream } from "node:fs";
import os from "node:os";
import path from "node:path";

import { UiDriver } from "../cdp/actions.ts";
import { Cdp, waitForDebugger } from "../cdp/client.ts";
import { defaultDataRoot } from "../config.ts";
import { isAlive, killTree, sleep } from "../process/run.ts";
import { SessionTelemetry } from "../telemetry/session-telemetry.ts";
import { createWorkspace } from "./fixtures.ts";
import type { Fixture, SessionDocument } from "./fixtures.ts";
import { startTauri, startVite } from "./launcher.ts";
import { writeGitConfig, writeSession, writeSettings } from "./settings.ts";

export type Phase = "stopped" | "starting" | "ready" | "failed";

export interface LaunchOptions {
    reset?: boolean;
    timeoutMs?: number;
    reactScan?: boolean;
}

export interface Status {
    running: boolean;
    ready: boolean;
    phase: Phase;
    lastError: string | null;
    root: string;
    ports: { vite?: number; debug?: number };
    pid: number | null;
    title: string | null;
    url: string | null;
    refs: number;
    uptimeMs: number;
    reactScan: boolean;
    fixtures: Fixture[];
    logFiles: {
        app: string;
        harness: string;
        vite: string;
    };
}

function tailLines(file: string, count: number): string[] {
    if (!existsSync(file)) return [];
    try {
        const lines = readFileSync(file, "utf8").split(/\r?\n/);
        return lines.slice(Math.max(0, lines.length - count));
    } catch {
        return [];
    }
}

export class IsolatedApp {
    private readonly repoRoot: string;
    private readonly baseRoot: string;
    private root: string;
    private phase: Phase = "stopped";
    private ready = false;
    private lastError: string | null = null;
    private ports: { vite?: number; debug?: number } = {};
    private startedAt: number | null = null;
    private fixtures: Fixture[] = [];
    private session: SessionDocument | null = null;
    private reactScan = false;
    private tauriProcess: ChildProcess | null = null;
    private viteProcess: ChildProcess | null = null;
    private logStreams: WriteStream[] = [];
    private cdp: Cdp | null = null;
    private driver: UiDriver | null = null;
    private launchPromise: Promise<void> | null = null;
    private exitPromise: Promise<number | null> | null = null;
    private readonly sessionTelemetry = new SessionTelemetry();

    constructor({ repoRoot }: { repoRoot: string }) {
        this.repoRoot = repoRoot;
        this.baseRoot = defaultDataRoot;
        this.root = defaultDataRoot;
    }

    private pickRoot(): string {
        const base = this.baseRoot;
        if (base === this.repoRoot || base === os.homedir()) {
            throw new Error(
                "Refusing to use the repository or home directory as the MCP data root"
            );
        }
        const lockPath = path.join(base, "mcp.lock");
        if (existsSync(lockPath)) {
            try {
                const lock = JSON.parse(readFileSync(lockPath, "utf8")) as {
                    pid?: number;
                    appPid?: number;
                    vitePid?: number;
                };
                if (lock.pid !== process.pid && isAlive(lock.pid)) {
                    return `${base}-${process.pid}`;
                }
                // The MCP process died without stopping its children. Reap
                // them before reusing the WebView2 data folder.
                if (isAlive(lock.appPid)) killTree(lock.appPid);
                if (isAlive(lock.vitePid)) killTree(lock.vitePid);
            } catch {
                // A corrupt lock is stale.
            }
        }
        return base;
    }

    private writeLock(extra: { vitePid?: number; appPid?: number } = {}): void {
        mkdirSync(this.root, { recursive: true });
        writeFileSync(
            path.join(this.root, "mcp.lock"),
            JSON.stringify({
                pid: process.pid,
                startedAt: new Date().toISOString(),
                ...extra,
            })
        );
    }

    async launch(options: LaunchOptions = {}): Promise<Status> {
        if (this.running) return this.status();

        this.root = this.pickRoot();
        const configDir = path.join(this.root, "config");
        const cacheDir = path.join(this.root, "cache");
        const logDir = path.join(this.root, "logs");
        const webviewDir = path.join(this.root, "webview");
        const workspace = path.join(this.root, "workspace");

        if (options.reset) {
            rmSync(this.root, { recursive: true, force: true });
        }
        for (const dir of [configDir, cacheDir, logDir, webviewDir]) {
            mkdirSync(dir, { recursive: true });
        }
        this.writeLock();

        this.phase = "starting";
        this.lastError = null;
        this.startedAt = Date.now();
        this.reactScan = options.reactScan ?? false;

        try {
            const created = await createWorkspace(this.repoRoot, workspace);
            this.fixtures = created.fixtures;
            this.session = created.session;
            writeSettings(configDir, workspace);
            writeSession(configDir, this.session, this.fixtures);
            writeGitConfig(this.root);
            await this.sessionTelemetry.start();

            const vite = await startVite({
                repoRoot: this.repoRoot,
                logDir,
                reactScan: this.reactScan,
            });
            this.viteProcess = vite.process;
            this.logStreams.push(vite.log);
            this.ports.vite = vite.port;
            this.writeLock({ vitePid: vite.process.pid });

            const tauri = await startTauri({
                repoRoot: this.repoRoot,
                root: this.root,
                logDir,
                webviewDir,
                vitePort: vite.port,
                reactScan: this.reactScan,
                telemetryUrl: this.sessionTelemetry.endpoint,
            });
            this.tauriProcess = tauri.process;
            this.logStreams.push(tauri.log);
            this.ports.debug = tauri.debugPort;
            this.exitPromise = tauri.exitPromise;
            this.writeLock({
                vitePid: vite.process.pid,
                appPid: tauri.process.pid,
            });

            tauri.process.on("exit", (code) => {
                this.ready = false;
                if (this.phase === "starting" && code !== 0) {
                    this.phase = "failed";
                    this.lastError = `Tauri dev exited with code ${code}. Check logs.`;
                }
            });
        } catch (error) {
            this.phase = "failed";
            this.lastError = String((error as Error).stack ?? error);
            await this.stop();
            throw error;
        }

        this.launchPromise = this.finishLaunch(options.timeoutMs ?? 240000)
            .catch((error: unknown) => {
                if (this.phase === "stopped") return;
                this.phase = "failed";
                this.lastError = String((error as Error).stack ?? error);
                this.ready = false;
            })
            .finally(() => {
                this.launchPromise = null;
            });

        return this.status();
    }

    private isAppTarget(target: { url: string; title: string }): boolean {
        return (
            target.url.startsWith("http://localhost") ||
            target.url.startsWith("http://127.0.0.1") ||
            target.title === "gitau"
        );
    }

    private async finishLaunch(timeoutMs: number): Promise<void> {
        const target = await Promise.race([
            waitForDebugger(this.ports.debug ?? 0, timeoutMs, (candidate) =>
                this.isAppTarget(candidate)
            ),
            (this.exitPromise ?? Promise.resolve(1)).then((code) => {
                throw new Error(
                    `Tauri dev exited with code ${code}. Check the logs for the build error.`
                );
            }),
        ]);
        this.cdp = await Cdp.connect(target.webSocketDebuggerUrl);
        await this.cdp.send("Page.enable");
        await this.cdp.send("Runtime.enable");
        await this.cdp.send("DOM.enable");
        this.driver = new UiDriver(this.cdp, this.repoRoot);
        await this.waitForApp(timeoutMs);
        this.ready = true;
        this.phase = "ready";
    }

    private async waitForApp(timeoutMs: number): Promise<void> {
        const deadline = Date.now() + Math.min(timeoutMs, 60000);
        let last = "";
        while (Date.now() < deadline) {
            if (!this.cdp) break;
            try {
                const ready = await this.cdp.evaluate<boolean>(`(() => {
                    if (!window.__TAURI_INTERNALS__) return false;
                    if (!document.body) return false;
                    if (!document.querySelector("[data-slot='tabs-strip']")) return false;
                    return document.body.innerText.trim().length > 0;
                })()`);
                if (ready) return;
            } catch (error) {
                last = String((error as Error).message ?? error);
            }
            await sleep(200);
        }
        throw new Error(
            `The app page did not become ready${last ? `: ${last}` : ""}`
        );
    }

    async waitForReady(timeoutMs = 55000): Promise<Status> {
        const deadline = Date.now() + timeoutMs;
        while (Date.now() < deadline) {
            if (this.phase === "failed") {
                throw new Error(
                    this.lastError ?? "The isolated app failed to start."
                );
            }
            if (this.ready) return this.status();
            await sleep(200);
        }
        return this.status();
    }

    get dataRoot(): string {
        return this.root;
    }

    get telemetry(): SessionTelemetry {
        return this.sessionTelemetry;
    }

    get running(): boolean {
        return (
            this.tauriProcess !== null && this.tauriProcess.exitCode === null
        );
    }

    async status(): Promise<Status> {
        let title: string | null = null;
        let url: string | null = null;
        let refs = 0;
        if (this.cdp && !this.cdp.closed) {
            try {
                title = await this.cdp.evaluate<string>("document.title");
                url = await this.cdp.evaluate<string>("location.href");
            } catch {
                // Keep the status even when the page is navigating.
            }
        }
        refs = this.driver?.refCount ?? 0;
        return {
            running: this.running,
            ready: this.ready && this.running,
            phase: this.phase,
            lastError: this.lastError,
            root: this.root,
            ports: { ...this.ports },
            pid: this.tauriProcess?.pid ?? null,
            title,
            url,
            refs,
            uptimeMs: this.startedAt ? Date.now() - this.startedAt : 0,
            reactScan: this.reactScan,
            fixtures: this.fixtures,
            logFiles: {
                app: path.join(this.root, "logs", "gitau-dev.log"),
                harness: path.join(this.root, "logs", "mcp-tauri.log"),
                vite: path.join(this.root, "logs", "mcp-vite.log"),
            },
        };
    }

    async stop(options: { removeData?: boolean } = {}): Promise<void> {
        this.ready = false;
        this.phase = "stopped";
        this.lastError = null;
        this.launchPromise = null;
        this.driver = null;
        this.cdp?.close();
        this.cdp = null;
        killTree(this.tauriProcess?.pid);
        killTree(this.viteProcess?.pid);
        this.tauriProcess = null;
        this.viteProcess = null;
        this.exitPromise = null;
        for (const stream of this.logStreams) {
            try {
                stream.end();
            } catch {
                // Already closed.
            }
        }
        this.logStreams = [];
        await this.sessionTelemetry.stop();
        try {
            rmSync(path.join(this.root, "mcp.lock"), { force: true });
        } catch {
            // Best effort.
        }
        if (options.removeData) {
            rmSync(this.root, { recursive: true, force: true });
        }
    }

    async ensureDriver(): Promise<UiDriver> {
        if (this.driver && this.cdp && !this.cdp.closed) return this.driver;

        // Tauri dev restarts the webview after a Rust rebuild and a page
        // reload drops the old socket; reconnect to the same debug port.
        if (this.running && this.ports.debug) {
            try {
                const target = await waitForDebugger(
                    this.ports.debug,
                    10000,
                    (candidate) => this.isAppTarget(candidate)
                );
                this.cdp = await Cdp.connect(target.webSocketDebuggerUrl);
                await this.cdp.send("Page.enable");
                await this.cdp.send("Runtime.enable");
                await this.cdp.send("DOM.enable");
                this.driver = new UiDriver(this.cdp, this.repoRoot);
                this.ready = true;
                this.phase = "ready";
            } catch {
                // Fall through to the phase-specific error.
            }
        }

        if (!this.driver && this.launchPromise) {
            await Promise.race([this.launchPromise, sleep(20000)]);
        }
        if (!this.driver || !this.cdp || this.cdp.closed) {
            const hint =
                this.phase === "starting"
                    ? "The isolated app is still starting; call wait_ready or status."
                    : "The isolated app is not running; call launch first.";
            throw new Error(hint);
        }
        return this.driver;
    }

    logs(lines = 120): {
        app: string[];
        harness: string[];
        vite: string[];
    } {
        const count = Math.max(1, Math.min(lines, 2000));
        return {
            app: tailLines(
                path.join(this.root, "logs", "gitau-dev.log"),
                count
            ),
            harness: tailLines(
                path.join(this.root, "logs", "mcp-tauri.log"),
                count
            ),
            vite: tailLines(
                path.join(this.root, "logs", "mcp-vite.log"),
                count
            ),
        };
    }

    fixtureList(): Fixture[] {
        const workspace = path.join(this.root, "workspace");
        if (!existsSync(workspace)) return [];
        return readdirSync(workspace, { withFileTypes: true })
            .filter((entry) => entry.isDirectory())
            .map((entry) => ({
                name: entry.name,
                path: path.join(workspace, entry.name),
            }));
    }
}
