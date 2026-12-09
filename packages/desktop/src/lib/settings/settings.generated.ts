/**
 * GENERATED FILE - do not edit by hand.
 *
 * Source of truth: crates/tauri/src/settings/schema.rs
 * Regenerate with: cargo run -p gitau --bin export_settings --features devtools
 * Freshness is verified by cargo test (settings::tests::generated_typescript_is_fresh).
 */

export interface SettingsValues {
    closeRepoWithLastTab: boolean;
    pinnedRepos: string[];
    commitFileListOpen: boolean;
    lastRepositoryDirectory: string;
    repoSidebarWidth: number;
    onboardingComplete: boolean;
    newRepoDestination: string;
    theme: "system" | "light" | "dark";
    fontSans: string;
    fontMono: string;
    fontHeading: string;
    fontDisplay: string;
    diffViewMode: "unified" | "split";
    imageDiffViewMode: "sideBySide" | "swipe" | "difference";
    syntaxThemeLight: "gitauLight" | "catppuccinLatte" | "coldarkCold" | "github" | "gruvboxLight" | "inspiredGithub" | "monokaiExtendedLight" | "oneHalfLight" | "solarizedLight" | "base16OceanLight";
    syntaxThemeDark: "gitauDark" | "catppuccinFrappe" | "catppuccinMacchiato" | "catppuccinMocha" | "coldarkDark" | "darkNeon" | "dracula" | "gruvboxDark" | "monokaiExtended" | "monokaiExtendedBright" | "monokaiExtendedOrigin" | "nord" | "oneHalfDark" | "solarizedDark" | "sublimeSnazzy" | "twoDark" | "base16EightiesDark" | "base16MochaDark" | "base16OceanDark" | "zenburn";
    shortcutIcons: boolean;
    editorCommand: string;
    terminalCommand: string;
    defaultBranchName: string;
    historyPageSize: number;
    globalGitignore: string;
    telemetryEnabled: boolean;
    goToSettings: string;
    openCommand: string;
    openShortcutsHelp: string;
    switchChangesPanelShortcut: string;
    switchHistoryPanelShortcut: string;
    filterChangesShortcut: string;
    switchOverviewViewShortcut: string;
    switchGraphViewShortcut: string;
    switchIssuesViewShortcut: string;
    switchPullsViewShortcut: string;
    switchReadmeViewShortcut: string;
    stageAllShortcut: string;
    unstageAllShortcut: string;
    discardAllShortcut: string;
    focusCommitSummaryShortcut: string;
    fetchShortcut: string;
    pullShortcut: string;
    pushShortcut: string;
    openInEditorShortcut: string;
    openInTerminalShortcut: string;
    newTabShortcut: string;
    closeTabShortcut: string;
    reopenClosedTabShortcut: string;
    nextTabShortcut: string;
    previousTabShortcut: string;
}

export type SettingKey = keyof SettingsValues;
export type ThemeMode = SettingsValues["theme"];

export const SHORTCUT_SETTING_KEYS = [
    "goToSettings",
    "openCommand",
    "openShortcutsHelp",
    "switchChangesPanelShortcut",
    "switchHistoryPanelShortcut",
    "filterChangesShortcut",
    "switchOverviewViewShortcut",
    "switchGraphViewShortcut",
    "switchIssuesViewShortcut",
    "switchPullsViewShortcut",
    "switchReadmeViewShortcut",
    "stageAllShortcut",
    "unstageAllShortcut",
    "discardAllShortcut",
    "focusCommitSummaryShortcut",
    "fetchShortcut",
    "pullShortcut",
    "pushShortcut",
    "openInEditorShortcut",
    "openInTerminalShortcut",
    "newTabShortcut",
    "closeTabShortcut",
    "reopenClosedTabShortcut",
    "nextTabShortcut",
    "previousTabShortcut",
] as const;

export type ShortcutSettingKey = typeof SHORTCUT_SETTING_KEYS[number];
