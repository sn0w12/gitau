import { spawn, spawnSync } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import net from "node:net";

export interface RunOptions {
    cwd?: string;
    env?: NodeJS.ProcessEnv;
}

export interface BackgroundProcess {
    process: ChildProcess;
    output: string;
}

export function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isAlive(pid: number | undefined): boolean {
    if (!pid) return false;
    try {
        process.kill(pid, 0);
        return true;
    } catch (error) {
        return (error as NodeJS.ErrnoException).code === "EPERM";
    }
}

export function killTree(pid: number | undefined): void {
    if (!pid) return;
    if (process.platform === "win32") {
        spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
            stdio: "ignore",
        });
        return;
    }
    try {
        process.kill(-pid, "SIGTERM");
    } catch {
        try {
            process.kill(pid, "SIGTERM");
        } catch {
            // Already gone.
        }
    }
}

export function runProcess(
    command: string,
    args: string[],
    options: RunOptions = {}
): Promise<string> {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, {
            cwd: options.cwd,
            env: options.env ?? process.env,
            stdio: ["ignore", "pipe", "pipe"],
            windowsHide: true,
        });
        let output = "";
        child.stdout?.on("data", (chunk: Buffer) => {
            output += chunk.toString();
        });
        child.stderr?.on("data", (chunk: Buffer) => {
            output += chunk.toString();
        });
        child.on("error", reject);
        child.on("exit", (code) => {
            if (code === 0) {
                resolve(output);
            } else {
                reject(
                    new Error(
                        `${command} ${args.join(" ")} exited with ${code}\n${output.slice(-4000)}`
                    )
                );
            }
        });
    });
}

export function startProcess(
    command: string,
    args: string[],
    options: RunOptions = {}
): BackgroundProcess {
    const child = spawn(command, args, {
        cwd: options.cwd,
        env: options.env ?? process.env,
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
        detached: process.platform !== "win32",
    });
    let output = "";
    child.stdout?.on("data", (chunk: Buffer) => {
        output += chunk.toString();
    });
    child.stderr?.on("data", (chunk: Buffer) => {
        output += chunk.toString();
    });
    return { process: child, output };
}

export function freePort(): Promise<number> {
    return new Promise((resolve, reject) => {
        const server = net.createServer();
        server.unref();
        server.on("error", reject);
        server.listen(0, "127.0.0.1", () => {
            const address = server.address();
            const port =
                address && typeof address === "object" ? address.port : 0;
            server.close(() => resolve(port));
        });
    });
}

export async function waitForHttp(
    url: string,
    timeoutMs: number
): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    let lastError = "";
    while (Date.now() < deadline) {
        try {
            const response = await fetch(url, {
                signal: AbortSignal.timeout(2000),
            });
            if (response.ok) return;
            lastError = `HTTP ${response.status}`;
        } catch (error) {
            lastError = String((error as Error).message ?? error);
        }
        await sleep(200);
    }
    throw new Error(
        `Timed out waiting for ${url}${lastError ? `: ${lastError}` : ""}`
    );
}
