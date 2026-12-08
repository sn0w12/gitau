import { writeFileSync } from "node:fs";
import path from "node:path";

import type { Fixture, SessionDocument } from "./fixtures.ts";

export function writeSettings(configDir: string, workspace: string): void {
    const settings = {
        version: 1,
        values: {
            onboardingComplete: true,
            // The isolated app points telemetry at the MCP's local sink, so
            // enabling it here never sends data to the real server.
            telemetryEnabled: true,
            lastRepositoryDirectory: workspace,
            repoSidebarWidth: 350,
            closeRepoWithLastTab: true,
        },
    };
    writeFileSync(
        path.join(configDir, "settings.json"),
        `${JSON.stringify(settings, null, 4)}\n`
    );
}

export function writeSession(
    configDir: string,
    session: SessionDocument,
    fixtures: Fixture[]
): void {
    const target =
        fixtures.find((fixture) =>
            fixture.name.includes("03-dirty-conflicted")
        ) ?? fixtures[0];
    if (target) {
        const tabId = "tab-gitau-mcp";
        session.tabs = [
            {
                tabId,
                title: target.name,
                repoPath: target.path,
                lastResolvedHref: "/repo/1",
            },
        ];
        session.activeTabId = tabId;
    }
    writeFileSync(
        path.join(configDir, "session.json"),
        `${JSON.stringify(session, null, 4)}\n`
    );
}

export function writeGitConfig(root: string): void {
    writeFileSync(
        path.join(root, "gitconfig"),
        [
            "[user]",
            "    name = gitau MCP",
            "    email = gitau-mcp@example.test",
            "[commit]",
            "    gpgsign = false",
            "[init]",
            "    defaultBranch = main",
            "",
        ].join("\n")
    );
}
