import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { createWriteStream, existsSync, writeFileSync } from "node:fs";
import type { WriteStream } from "node:fs";
import path from "node:path";

import { freePort, startProcess, waitForHttp } from "../process/run.ts";

export interface StartedVite {
    process: ChildProcess;
    log: WriteStream;
    port: number;
}

export interface StartedTauri {
    process: ChildProcess;
    log: WriteStream;
    debugPort: number;
    exitPromise: Promise<number | null>;
}

export interface StartViteOptions {
    repoRoot: string;
    logDir: string;
    reactScan: boolean;
}

export interface StartTauriOptions {
    repoRoot: string;
    root: string;
    logDir: string;
    webviewDir: string;
    vitePort: number;
    reactScan: boolean;
    telemetryUrl: string;
}

function scanEnvironment(reactScan: boolean): NodeJS.ProcessEnv {
    const env = { ...process.env };
    if (reactScan) {
        delete env.GITAU_SCREENSHOTS;
    } else {
        env.GITAU_SCREENSHOTS = "1";
    }
    return env;
}

export async function startVite(
    options: StartViteOptions
): Promise<StartedVite> {
    const port = await freePort();
    const viteBin = path.join(
        options.repoRoot,
        "node_modules",
        "vite",
        "bin",
        "vite.js"
    );
    if (!existsSync(viteBin)) {
        throw new Error(`Vite is not installed at ${viteBin}`);
    }

    const log = createWriteStream(path.join(options.logDir, "mcp-vite.log"), {
        flags: "a",
    });
    const child = startProcess(
        process.execPath,
        [
            viteBin,
            "dev",
            "--host",
            "127.0.0.1",
            "--port",
            String(port),
            "--strictPort",
        ],
        {
            cwd: path.join(options.repoRoot, "packages", "desktop"),
            env: scanEnvironment(options.reactScan),
        }
    ).process;
    child.stdout?.pipe(log);
    child.stderr?.pipe(log);

    await waitForHttp(`http://127.0.0.1:${port}/`, 60000);
    return { process: child, log, port };
}

export async function startTauri(
    options: StartTauriOptions
): Promise<StartedTauri> {
    const debugPort = await freePort();
    const configPath = path.join(options.root, "tauri.mcp.conf.json");
    writeFileSync(
        configPath,
        `${JSON.stringify(
            {
                build: {
                    beforeDevCommand: "",
                    devUrl: `http://127.0.0.1:${options.vitePort}`,
                },
            },
            null,
            4
        )}\n`
    );

    const tauriCli = path.join(
        options.repoRoot,
        "node_modules",
        "@tauri-apps",
        "cli",
        "tauri.js"
    );
    if (!existsSync(tauriCli)) {
        throw new Error(`Tauri CLI is not installed at ${tauriCli}`);
    }

    const existingArgs =
        process.env.WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS ?? "";
    const log = createWriteStream(path.join(options.logDir, "mcp-tauri.log"), {
        flags: "a",
    });

    const child = spawn(
        process.execPath,
        [
            tauriCli,
            "dev",
            "--config",
            "crates/tauri/tauri.dev.conf.json",
            "--config",
            configPath,
            "--",
            "--",
            "--data-dir",
            options.root,
        ],
        {
            cwd: options.repoRoot,
            env: {
                ...scanEnvironment(options.reactScan),
                WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
                    `${existingArgs} --remote-debugging-port=${debugPort}`.trim(),
                WEBVIEW2_USER_DATA_FOLDER: options.webviewDir,
                GIT_CONFIG_GLOBAL: path.join(options.root, "gitconfig"),
                GIT_CONFIG_NOSYSTEM: "1",
                GITAU_TELEMETRY_URL: options.telemetryUrl,
                GITAU_MCP: "1",
            },
            stdio: ["ignore", "pipe", "pipe"],
            windowsHide: true,
            detached: process.platform !== "win32",
        }
    );
    child.stdout?.pipe(log);
    child.stderr?.pipe(log);

    const exitPromise = new Promise<number | null>((resolve) => {
        child.once("exit", (code) => resolve(code));
    });

    return { process: child, log, debugPort, exitPromise };
}
