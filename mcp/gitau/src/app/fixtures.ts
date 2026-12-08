import { readFileSync } from "node:fs";
import path from "node:path";

import { runProcess } from "../process/run.ts";

export interface Fixture {
    name: string;
    path: string;
}

export interface SessionRepository {
    path: string;
    addedAt: number;
}

export interface SessionTab {
    tabId: string;
    title: string;
    repoPath?: string;
    lastResolvedHref?: string;
    titleBadge?: string;
}

export interface SessionDocument {
    version: number;
    tabs?: SessionTab[];
    activeTabId?: string | null;
    repositories?: SessionRepository[];
    lastFetched?: Record<string, number>;
    [key: string]: unknown;
}

export interface Workspace {
    fixtures: Fixture[];
    session: SessionDocument;
}

export async function createWorkspace(
    repoRoot: string,
    workspace: string
): Promise<Workspace> {
    const script = path.join(repoRoot, "scripts", "create-dev-workspace.mjs");
    await runProcess(process.execPath, [script, workspace], {
        cwd: repoRoot,
    });
    const sessionPath = path.join(workspace, "session.json");
    const session = JSON.parse(
        readFileSync(sessionPath, "utf8")
    ) as SessionDocument;
    const fixtures = (session.repositories ?? []).map((repository) => ({
        name: path.basename(repository.path),
        path: repository.path,
    }));
    return { fixtures, session };
}
