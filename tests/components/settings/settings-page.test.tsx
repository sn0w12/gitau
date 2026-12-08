import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TabContext } from "@/contexts/tab-context";
import type { SettingsSchema } from "@/lib/backend/protocol";
import type { SettingsValues } from "@/lib/settings/settings.generated";
import { SettingsPage } from "@/routes/settings-page";
import {
    configureSettingsSaver,
    getSetting,
    initializeSettings,
    resetSettingsForTests,
} from "@/stores/settings-store";

vi.mock("@tauri-apps/plugin-os", () => ({
    platform: () => "windows",
}));

// jsdom has no ResizeObserver; the settings page constructs one to measure
// its animated tab panel during render.
if (typeof globalThis.ResizeObserver === "undefined") {
    (globalThis as Record<string, unknown>).ResizeObserver = class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
}

const schema: SettingsSchema = {
    tabs: [
        {
            id: "general",
            label: "General",
            sections: [
                {
                    id: "repositories",
                    title: "Repositories",
                    settings: [
                        {
                            key: "closeRepoWithLastTab",
                            label: "Close repository with last tab",
                            description: "Closes the repo.",
                            kind: "boolean",
                            defaultValue: true,
                            hidden: false,
                        },
                        {
                            key: "pinnedRepos",
                            label: "Pinned repositories",
                            kind: "stringList",
                            defaultValue: [],
                            hidden: true,
                        },
                    ],
                },
                {
                    id: "editor",
                    title: "Editor",
                    settings: [
                        {
                            key: "editorCommand",
                            label: "Editor command",
                            description: "Command used by Open in editor.",
                            kind: "string",
                            defaultValue: "",
                            hidden: false,
                        },
                    ],
                },
                {
                    id: "shortcuts",
                    title: "Shortcuts",
                    settings: [
                        {
                            key: "newTabShortcut",
                            label: "New tab",
                            kind: "shortcut",
                            defaultValue: "Mod+T",
                            hidden: false,
                        },
                    ],
                },
            ],
        },
        {
            id: "appearance",
            label: "Appearance",
            sections: [
                {
                    id: "theme-section",
                    title: "Theme",
                    settings: [
                        {
                            key: "theme",
                            label: "Theme",
                            kind: "select",
                            options: [
                                { value: "system", label: "System" },
                                { value: "light", label: "Light" },
                                { value: "dark", label: "Dark" },
                            ],
                            defaultValue: "system",
                            hidden: false,
                        },
                    ],
                },
            ],
        },
    ],
};

function initialize(overrides: Partial<SettingsValues> = {}): void {
    initializeSettings({
        schema,
        values: {
            closeRepoWithLastTab: true,
            pinnedRepos: [],
            editorCommand: "",
            newTabShortcut: "Mod+T",
            theme: "system",
            ...overrides,
        },
        savedKeys: [],
    });
}

async function renderPage(): Promise<ReturnType<typeof render>> {
    const view = render(
        <TabContext.Provider value="test-tab">
            <SettingsPage />
        </TabContext.Provider>
    );
    await waitFor(() => {
        expect(
            view.container.querySelector(
                '[data-slot="setting-control"] > :not([aria-hidden="true"])'
            )
        ).not.toBeNull();
    });
    return view;
}

describe("SettingsPage", () => {
    beforeEach(() => {
        resetSettingsForTests();
        configureSettingsSaver(null);
        initialize();
    });

    afterEach(() => {
        cleanup();
    });

    it("renders visible settings and excludes hidden ones", async () => {
        const { container } = await renderPage();

        expect(
            screen.getByText("Close repository with last tab")
        ).toBeDefined();
        expect(screen.queryByText("Pinned repositories")).toBeNull();
        // Hidden stringList never renders a control.
        expect(container.textContent).not.toContain("Pinned");
    });

    it("renders the editor command as a text input", async () => {
        const { container } = await renderPage();

        expect(screen.getByText("Editor command")).toBeDefined();
        const input = container.querySelector(
            '[data-slot="setting-control"] input[data-slot="input"]'
        );
        expect(input).not.toBeNull();
        expect((input as HTMLInputElement).value).toBe("");
    });

    it("maps each setting kind to its control", async () => {
        const { container } = await renderPage();

        // boolean -> switch (Base UI renders a span[role=switch])
        expect(container.querySelector('[role="switch"]')).not.toBeNull();

        // shortcut -> kbd chord tokens (Mod resolves to the chevron icon)
        expect(container.querySelector("svg.lucide-chevron-up")).not.toBeNull();
        expect(screen.getByText("T")).toBeDefined();
    });

    it("switches between schema tabs", async () => {
        const { container } = await renderPage();

        // Only the active panel is mounted; General starts active.
        expect(
            container.querySelector('[data-slot="select-trigger"]')
        ).toBeNull();

        fireEvent.click(screen.getByText("Appearance"));

        await waitFor(() => {
            expect(
                container.querySelector('[data-slot="select-trigger"]')
            ).not.toBeNull();
        });
        expect(screen.queryByText("Close repository with last tab")).toBeNull();
    });

    it("writes through the typed store when a boolean is toggled", async () => {
        const { container } = await renderPage();

        const toggle = container.querySelector('[role="switch"]');
        if (!toggle) throw new Error("switch not rendered");
        fireEvent.click(toggle);

        expect(getSetting("closeRepoWithLastTab")).toBe(false);
    });

    it("filters settings by label across tabs", async () => {
        await renderPage();

        fireEvent.change(screen.getByLabelText("Search settings"), {
            target: { value: "editor" },
        });

        expect(screen.getByText("Editor command")).toBeDefined();
        expect(screen.queryByText("Close repository with last tab")).toBeNull();
    });

    it("filters settings by description", async () => {
        await renderPage();

        fireEvent.change(screen.getByLabelText("Search settings"), {
            target: { value: "Closes the repo." },
        });

        expect(
            screen.getByText("Close repository with last tab")
        ).toBeDefined();
        expect(screen.queryByText("Editor command")).toBeNull();
    });

    it("filters settings by their active value", async () => {
        initialize({ theme: "dark" });
        const { container } = await renderPage();

        fireEvent.change(screen.getByLabelText("Search settings"), {
            target: { value: "dark" },
        });

        await waitFor(() => {
            expect(screen.getByText("Dark")).toBeDefined();
        });
        expect(
            container.querySelector('[data-slot="select-trigger"]')
        ).not.toBeNull();
    });

    it("skips hidden settings and reports no matches", async () => {
        await renderPage();

        fireEvent.change(screen.getByLabelText("Search settings"), {
            target: { value: "pinned" },
        });

        expect(screen.queryByText("Pinned repositories")).toBeNull();
        expect(screen.getByText(/No settings match "pinned"/)).toBeDefined();
    });

    it("clears the query when a tab is selected", async () => {
        await renderPage();
        const search = screen.getByLabelText(
            "Search settings"
        ) as HTMLInputElement;

        fireEvent.change(search, { target: { value: "dark" } });
        fireEvent.click(screen.getByText("General"));

        expect(search.value).toBe("");
        expect(
            screen.getByText("Close repository with last tab")
        ).toBeDefined();
    });
});
