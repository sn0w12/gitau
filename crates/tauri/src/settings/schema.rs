//! The single place where application settings are declared. Adding a
//! setting here automatically exposes it to persistence, validation, the
//! typed frontend hooks, and (unless hidden) the settings UI.

use super::model::{
    SelectOption, SettingDefinition, SettingType, SettingValue, SettingsSchema, SettingsSection,
    SettingsTab,
};

const SYNTAX_THEME_LIGHT_KEY: &str = "syntaxThemeLight";
const SYNTAX_THEME_DARK_KEY: &str = "syntaxThemeDark";

/// The select options mirror the highlighter's embedded theme registry so
/// schema validation and theme resolution can never disagree.
fn syntax_theme_options(dark: bool) -> Vec<SelectOption> {
    highlight::theme_options()
        .filter(|(_, _, theme_dark)| *theme_dark == dark)
        .map(|(value, label, _)| SelectOption::new(value, label))
        .collect()
}

fn syntax_theme_select(
    key: &'static str,
    label: &'static str,
    description: &'static str,
    default: &'static str,
    dark: bool,
) -> SettingDefinition {
    SettingDefinition::new(
        key,
        label,
        SettingType::Select {
            options: syntax_theme_options(dark),
            source: None,
        },
    )
    .description(description)
    .default_value(SettingValue::Str(default.to_owned()))
}

fn boolean(key: &'static str, label: &'static str) -> SettingDefinition {
    SettingDefinition::new(key, label, SettingType::Boolean)
}

fn select(
    key: &'static str,
    label: &'static str,
    options: &[(&'static str, &'static str)],
) -> SettingDefinition {
    SettingDefinition::new(
        key,
        label,
        SettingType::Select {
            options: options
                .iter()
                .map(|(value, option_label)| SelectOption::new(value, option_label))
                .collect(),
            source: None,
        },
    )
}

fn select_with_source(
    key: &'static str,
    label: &'static str,
    source: &'static str,
    options: &[(&'static str, &'static str)],
) -> SettingDefinition {
    SettingDefinition::new(
        key,
        label,
        SettingType::Select {
            options: options
                .iter()
                .map(|(value, option_label)| SelectOption::new(value, option_label))
                .collect(),
            source: Some(source),
        },
    )
}

fn number(
    key: &'static str,
    label: &'static str,
    min: f64,
    max: f64,
    step: f64,
) -> SettingDefinition {
    SettingDefinition::new(
        key,
        label,
        SettingType::Number {
            min: Some(min),
            max: Some(max),
            step: Some(step),
        },
    )
}

fn string(key: &'static str, label: &'static str) -> SettingDefinition {
    SettingDefinition::new(key, label, SettingType::String)
}

fn font(key: &'static str, label: &'static str, default: &'static str) -> SettingDefinition {
    SettingDefinition::new(key, label, SettingType::Font)
        .default_value(SettingValue::Str(default.to_owned()))
}

fn multiline_string(key: &'static str, label: &'static str) -> SettingDefinition {
    SettingDefinition::new(key, label, SettingType::MultilineString)
}

fn shortcut(key: &'static str, label: &'static str) -> SettingDefinition {
    SettingDefinition::new(key, label, SettingType::Shortcut)
}

fn string_list(key: &'static str, label: &'static str) -> SettingDefinition {
    SettingDefinition::new(key, label, SettingType::StringList)
}

/// The builtin settings tree. Hidden entries live alongside visible ones so
/// they persist and validate identically.
pub fn builtin() -> SettingsSchema {
    let schema = SettingsSchema {
        tabs: vec![
            SettingsTab {
                id: "general",
                label: "General",
                sections: vec![
                    SettingsSection {
                        id: "repositories",
                        title: "Repositories",
                        settings: vec![
                            boolean("closeRepoWithLastTab", "Close repository with last tab")
                                .description(
                                    "Close the repository when its last open tab is closed.",
                                )
                                .default_value(SettingValue::Bool(true)),
                            string_list("pinnedRepos", "Pinned repositories")
                                .description("Repository paths pinned in the sidebar.")
                                .default_value(SettingValue::StringList(Vec::new()))
                                .hidden(),
                            boolean("commitFileListOpen", "Commit file list open")
                                .description("If the commit file list is open.")
                                .default_value(SettingValue::Bool(false))
                                .hidden(),
                            string("lastRepositoryDirectory", "Last repository directory")
                                .description(
                                    "Parent directory remembered across repository creation and cloning.",
                                )
                                .default_value(SettingValue::Str(String::new()))
                                .hidden(),
                            number("repoSidebarWidth", "Repository sidebar width", 240.0, 560.0, 1.0)
                                .description(
                                    "Sidebar width in pixels, shared by all repository tabs.",
                                )
                                .default_value(SettingValue::Number(350.0))
                                .hidden(),
                            boolean("onboardingComplete", "Onboarding complete")
                                .description("Indicates if the onboarding process is complete.")
                                .default_value(SettingValue::Bool(false))
                                .hidden(),
                        ],
                    },
                    SettingsSection {
                        id: "workspaces",
                        title: "Workspaces",
                        settings: vec![
                            select_with_source(
                                "newRepoDestination",
                                "New repository destination",
                                "workspaces",
                                &[("current", "Current workspace"), ("unfiled", "Unfiled")],
                            )
                            .default_value(SettingValue::Str("current".to_owned())),
                        ],
                    },
                    SettingsSection {
                        id: "appearance",
                        title: "Appearance",
                        settings: vec![
                            select(
                                "theme",
                                "Theme",
                                &[("system", "System"), ("light", "Light"), ("dark", "Dark")],
                            )
                            .description("Color scheme used across the app.")
                            .default_value(SettingValue::Str("system".to_owned())),
                            // Defaults must match BUNDLED_FONTS in packages/desktop/src/lib/fonts.ts.
                            font("fontSans", "Interface font", "Inter Variable")
                                .description(
                                    "Typeface used for interface text.",
                                ),
                            font("fontMono", "Code font", "Geist Mono Variable")
                                .description("Typeface used for code, diffs, and commit hashes."),
                            font("fontHeading", "Heading font", "Kalnia Variable")
                                .description("Typeface used for homepage heading."),
                            font("fontDisplay", "Display font", "Instrument Serif")
                                .description("Typeface used for large display text."),
                            select(
                                "diffViewMode",
                                "Diff view",
                                &[("unified", "Unified"), ("split", "Split")],
                            )
                            .description("Layout used by the diff viewer.")
                            .default_value(SettingValue::Str("unified".to_owned())),
                            select(
                                "imageDiffViewMode",
                                "Image diff view",
                                &[
                                    ("sideBySide", "Side by side"),
                                    ("swipe", "Swipe"),
                                    ("difference", "Difference"),
                                ],
                            )
                            .description("Layout used by image diffs.")
                            .default_value(SettingValue::Str("sideBySide".to_owned())),
                            syntax_theme_select(
                                SYNTAX_THEME_LIGHT_KEY,
                                "Syntax theme (light mode)",
                                "Highlighting colors used when the app theme is light.",
                                highlight::DEFAULT_LIGHT_THEME,
                                false,
                            ),
                            syntax_theme_select(
                                SYNTAX_THEME_DARK_KEY,
                                "Syntax theme (dark mode)",
                                "Highlighting colors used when the app theme is dark.",
                                highlight::DEFAULT_DARK_THEME,
                                true,
                            ),
                            boolean("shortcutIcons", "Shortcut icons")
                                .description(
                                    "Show modifier keys as symbols instead of text labels.",
                                )
                                .default_value(SettingValue::Bool(true)),
                        ],
                    },
                    SettingsSection {
                        id: "editor",
                        title: "Editor",
                        settings: vec![string("editorCommand", "Editor command")
                            .description(
                                "Command used by \"Open in editor\".",
                            )
                            .default_value(SettingValue::Str(String::new()))],
                    },
                    SettingsSection {
                        id: "terminal",
                        title: "Terminal",
                        settings: vec![string("terminalCommand", "Terminal command")
                            .description(
                                "Command used by \"Open in terminal\". Leave empty to use the system default terminal.",
                            )
                            .default_value(SettingValue::Str(String::new()))],
                    },
                    SettingsSection {
                        id: "git",
                        title: "Git",
                        settings: vec![
                            string("defaultBranchName", "Default branch name")
                                .description("Branch name used when initializing new repositories.")
                                .default_value(SettingValue::Str("main".to_owned())),
                            number("historyPageSize", "History page size", 10.0, 200.0, 10.0)
                                .description("Commits loaded per page in history views.")
                                .default_value(SettingValue::Number(50.0)),
                            multiline_string("globalGitignore", "Global gitignore")
                                .description("Ignore rules applied to every repository on this computer. One pattern per line.")
                                .default_value(SettingValue::Str(String::new())),
                        ],
                    },
                    SettingsSection {
                        id: "privacy",
                        title: "Privacy",
                        settings: vec![
                            boolean("telemetryEnabled", "Send anonymous telemetry")
                                .description(
                                    "Share anonymous timing and error data to help improve Gitau. Repository names, paths, branch names, and file contents are never sent.",
                                )
                                .default_value(SettingValue::Bool(false)),
                        ],
                    },
                ],
            },
            SettingsTab {
                id: "shortcuts",
                label: "Shortcuts",
                sections: vec![
                    SettingsSection {
                        id: "navigation",
                        title: "Navigation",
                        settings: vec![
                            shortcut("goToSettings", "Go to Settings")
                                .description("Opens the settings page.")
                                .default_value(SettingValue::Str("Mod+,".to_owned())),
                            shortcut("openCommand", "Open Command")
                                .description("Opens the command palette.")
                                .default_value(SettingValue::Str("Mod+K".to_owned())),
                            shortcut("openShortcutsHelp", "Open shortcut list")
                                .description("Toggles the keyboard shortcut list.")
                                .default_value(SettingValue::Str("F1".to_owned())),
                            shortcut("switchChangesPanelShortcut", "Switch to Changes panel")
                                .description("Shows the Changes panel in the sidebar.")
                                .default_value(SettingValue::Str("Alt+1".to_owned())),
                            shortcut("switchHistoryPanelShortcut", "Switch to History panel")
                                .description("Shows the History panel in the sidebar.")
                                .default_value(SettingValue::Str("Alt+2".to_owned())),
                            shortcut("filterChangesShortcut", "Filter file changes")
                                .description("Focuses the file filter in the Changes panel.")
                                .default_value(SettingValue::Str("Mod+F".to_owned())),
                        ],
                    },
                    SettingsSection {
                        id: "views",
                        title: "Repo views",
                        settings: vec![
                            shortcut("switchOverviewViewShortcut", "Switch to Overview view")
                                .description("Shows the Overview view in the main panel.")
                                .default_value(SettingValue::Str("Mod+O".to_owned())),
                            shortcut("switchGraphViewShortcut", "Switch to Commit Graph view")
                                .description("Shows the Commit Graph view in the main panel.")
                                .default_value(SettingValue::Str("Mod+G".to_owned())),
                            shortcut("switchIssuesViewShortcut", "Switch to Issues view")
                                .description("Shows the Issues view in the main panel.")
                                .default_value(SettingValue::Str("Mod+I".to_owned())),
                            shortcut("switchPullsViewShortcut", "Switch to Pull requests view")
                                .description("Shows the Pull requests view in the main panel.")
                                .default_value(SettingValue::Str("Mod+P".to_owned())),
                            shortcut("switchReadmeViewShortcut", "Switch to Readme view")
                                .description("Shows the Readme view in the main panel.")
                                .default_value(SettingValue::Str("Mod+Shift+R".to_owned())),
                        ],
                    },
                    SettingsSection {
                        id: "repository",
                        title: "Repository",
                        settings: vec![
                            shortcut("stageAllShortcut", "Stage all changes")
                                .description("Stages every unstaged change.")
                                .default_value(SettingValue::Str("Mod+Shift+A".to_owned())),
                            shortcut("unstageAllShortcut", "Unstage all changes")
                                .description("Unstages every staged change.")
                                .default_value(SettingValue::Str("Mod+Shift+U".to_owned())),
                            shortcut("discardAllShortcut", "Discard all changes")
                                .description("Discards every unstaged change after confirmation.")
                                .default_value(SettingValue::Str("Mod+Shift+D".to_owned())),
                            shortcut("focusCommitSummaryShortcut", "Focus commit summary")
                                .description("Moves focus to the commit summary field.")
                                .default_value(SettingValue::Str("Mod+Shift+C".to_owned())),
                            shortcut("fetchShortcut", "Fetch")
                                .description("Fetches from the primary remote.")
                                .default_value(SettingValue::Str("Mod+Shift+F".to_owned())),
                            shortcut("pullShortcut", "Pull")
                                .description("Pulls from the primary remote.")
                                .default_value(SettingValue::Str("Mod+Shift+L".to_owned())),
                            shortcut("pushShortcut", "Push")
                                .description("Pushes to the primary remote.")
                                .default_value(SettingValue::Str("Mod+Shift+P".to_owned())),
                            shortcut("openInEditorShortcut", "Open in editor")
                                .description("Opens the current repository in the configured editor.")
                                .default_value(SettingValue::Str("Mod+Shift+E".to_owned())),
                            shortcut("openInTerminalShortcut", "Open in terminal")
                                .description("Opens the current repository in the terminal.")
                                .default_value(SettingValue::Str("Mod+Alt+T".to_owned())),
                        ],
                    },
                    SettingsSection {
                        id: "tabs",
                        title: "Tabs",
                        settings: vec![
                            shortcut("newTabShortcut", "New tab")
                                .description("Open a new tab.")
                                .default_value(SettingValue::Str("Mod+T".to_owned())),
                            shortcut("closeTabShortcut", "Close tab")
                                .description("Close the active tab.")
                                .default_value(SettingValue::Str("Mod+W".to_owned())),
                            shortcut("reopenClosedTabShortcut", "Reopen closed tab")
                                .description("Reopen the most recently closed tab.")
                                .default_value(SettingValue::Str("Mod+Shift+T".to_owned())),
                            shortcut("nextTabShortcut", "Next tab")
                                .description("Switch to the next tab.")
                                .default_value(SettingValue::Str("Mod+Tab".to_owned())),
                            shortcut("previousTabShortcut", "Previous tab")
                                .description("Switch to the previous tab.")
                                .default_value(SettingValue::Str("Mod+Shift+Tab".to_owned())),
                        ],
                    },
                ],
            },
        ],
    };

    if let Err(reason) = schema.validate_invariants() {
        panic!("builtin settings schema invalid: {reason}");
    }
    schema
}
