#[cfg(target_os = "linux")]
mod cef_pump;
mod commands;
mod runtime_paths;
pub mod session;
pub mod settings;
mod state;
mod telemetry_service;

use std::sync::Arc;

use state::AppState;
use tauri::Manager;

const LOG_FILE_NAME: &str = if cfg!(debug_assertions) {
    "gitau-dev"
} else {
    "gitau"
};

fn prevent_default<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R> {
    use tauri_plugin_prevent_default::Flags;
    #[cfg(debug_assertions)]
    {
        tauri_plugin_prevent_default::Builder::new()
            .with_flags(Flags::empty())
            .build()
    }
    #[cfg(not(debug_assertions))]
    {
        tauri_plugin_prevent_default::Builder::new()
            .with_flags(Flags::CONTEXT_MENU)
            .build()
    }
}

/// `GITAU_WINDOW_CONTROLS_LEADING=1` draws the band on the leading edge in dev
/// builds, to check the left-hand titlebar layout without a right-to-left
/// Windows session.
fn window_controls_config() -> tauri_plugin_window_controls_overlay::Config {
    let config = tauri_plugin_window_controls_overlay::Config::new().height(32.0);
    if cfg!(debug_assertions) && std::env::var_os("GITAU_WINDOW_CONTROLS_LEADING").is_some() {
        config.leading(true)
    } else {
        config
    }
}

#[cfg(target_os = "linux")]
fn runtime_attrs() -> tauri_runtime_cef::Cef {
    tauri_runtime_cef::Cef::default()
        .disable_features([
            "SpareRendererForSitePerProcess",
            "BackForwardCache",
            "OptimizationHints",
            "OptimizationGuideModelDownloading",
            "OnDeviceHeadSuggest",
            "MediaRouter",
            "GlobalMediaControls",
            "HardwareMediaKeyHandling",
            "AutofillServerCommunication",
            "Translate",
            "TranslateUI",
            "InterestFeedContentSuggestions",
            "SegmentationPlatform",
        ])
        .safe_browsing(false)
        .spell_checking(false)
        .component_updates(false)
        .javascript_flags("--max-old-space-size=128")
        .command_line_args([
            ("--disable-background-networking", None::<String>),
            ("--disable-default-apps", None::<String>),
            ("--disable-sync", None::<String>),
            ("--disable-breakpad", None::<String>),
            ("--disable-crash-reporter", None::<String>),
            ("--disable-speech-api", None::<String>),
            ("--no-pings", None::<String>),
            ("--disable-domain-reliability", None::<String>),
            ("--disable-client-side-phishing-detection", None::<String>),
            ("--in-process-gpu", None::<String>),
            ("--renderer-process-limit", Some("1".to_string())),
        ])
}

#[cfg(not(target_os = "linux"))]
fn runtime_attrs() -> tauri_runtime_wry::Wry {
    tauri_runtime_wry::Wry::default()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let data_dir = runtime_paths::data_dir();
    let log_target = match data_dir.as_ref() {
        Some(root) => tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::Folder {
            path: root.join("logs"),
            file_name: Some(LOG_FILE_NAME.to_owned()),
        }),
        None => tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::LogDir {
            file_name: Some(LOG_FILE_NAME.to_owned()),
        }),
    };

    tauri::Builder::default()
        .runtime(runtime_attrs())
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(log::LevelFilter::Info)
                // The watcher backend logs every filesystem event at debug,
                // which buries app output whenever the worktree is busy.
                .level_for("notify", log::LevelFilter::Warn)
                .level_for("notify_types", log::LevelFilter::Warn)
                .targets([
                    tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::Stdout),
                    log_target,
                    tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::Webview),
                ])
                .build(),
        )
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_window_controls_overlay::init_with_config(
            window_controls_config(),
        ))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(external_navigation_plugin())
        .plugin(prevent_default())
        .register_asynchronous_uri_scheme_protocol(
            commands::diff_image::SCHEME,
            commands::diff_image::serve,
        )
        .manage(AppState::new(data_dir.is_some()))
        .setup(move |app| {
            #[cfg(target_os = "linux")]
            cef_pump::detach_chromium_work_source();

            let handle = app.handle().clone();
            crate::telemetry_service::initialize(&app.package_info().version.to_string());
            let setup_started = std::time::Instant::now();

            // Wayland gives a client no way to place a toplevel, and CEF's child
            // X11 host window consumes the pointer press, so a frameless window
            // cannot be moved there and setPosition is ignored. A decorated window
            // is moved by the compositor instead.
            #[cfg(target_os = "linux")]
            if let Some(window) = app.get_webview_window("main") {
                if let Err(error) = window.set_decorations(true) {
                    log::warn!("could not enable window decorations: {error}");
                }
            }

            // Settings live in the platform config dir; `--data-dir` redirects
            // them for isolated runs. If no dir is available the store keeps
            // operating on in-memory defaults.
            let state = handle.state::<AppState>();
            let config_dir = data_dir
                .as_ref()
                .map(|root| root.join("config"))
                .or_else(|| handle.path().app_config_dir().ok());
            let cache_dir = data_dir
                .as_ref()
                .map(|root| root.join("cache"))
                .or_else(|| handle.path().app_cache_dir().ok());

            match config_dir.as_ref() {
                Some(config_dir) => {
                    state.settings.initialize(config_dir.join("settings.json"));
                    commands::settings::refresh_global_ignore(&state);
                }
                None => {
                    log::warn!("app config dir unavailable; settings stay in memory");
                }
            }

            crate::telemetry_service::set_enabled(
                state
                    .settings
                    .get(crate::telemetry_service::ENABLED_SETTING_KEY)
                    .and_then(|value| value.as_bool())
                    .unwrap_or(false),
            );
            let launch =
                telemetry::sync_scope_unconditional(|| telemetry::SpanGuard::enter("app.launch"));
            launch.set_attribute(
                "settings_us",
                (setup_started.elapsed().as_micros() as u64).into(),
            );

            // Remote icons and remote repo info caches under the platform
            // cache dir; without it both stay in-memory only.
            match cache_dir.as_ref() {
                Some(cache_dir) => {
                    state.icons.initialize(cache_dir.join("remote-icons"));
                    state
                        .backend
                        .initialize_remote_info_cache(cache_dir.join("repo-info"));
                    state
                        .backend
                        .initialize_history_stats_cache(cache_dir.join("history-stats"));
                    commands::fonts::initialize_cache(cache_dir.join("fonts.json"));
                }
                None => {
                    log::warn!("app cache dir unavailable; icons stay in memory");
                }
            }
            launch.set_attribute(
                "caches_us",
                (setup_started.elapsed().as_micros() as u64).into(),
            );

            // The whole UI session (tabs + open repos) lives beside settings.
            // `--session <path>` overrides it so the dev workspace can run
            // against a fixture file.
            if let Some(path) = crate::session::session_path_override() {
                // A missing override would silently start empty (the store
                // treats it as first run), which looks like the flag was
                // ignored. Say so loudly instead.
                if !path.exists() {
                    log::warn!(
                        "session override does not exist, starting empty: {}",
                        path.display()
                    );
                }
                log::info!("using session file override: {}", path.display());
                state.session.initialize(path);
            } else if let Some(config_dir) = config_dir.as_ref() {
                state.session.initialize(config_dir.join("session.json"));
            } else {
                log::warn!("app config dir unavailable; session stays in memory");
            }

            let session_paths = crate::session::repo_paths(&state.session.load());
            let session_repo_count = session_paths.len() as u64;
            if !session_paths.is_empty() {
                let cell = Arc::clone(&state.startup_repos);
                let backend = Arc::clone(&state.backend);
                tauri::async_runtime::spawn(async move {
                    let _ = cell
                        .get_or_init(|| {
                            commands::session::open_session_repositories(backend, session_paths)
                        })
                        .await;
                });
            }
            launch.set_attribute(
                "session_us",
                (setup_started.elapsed().as_micros() as u64).into(),
            );
            launch.set_attribute("repos", session_repo_count.into());

            // Forge connection profile cache beside settings; access tokens
            // themselves live in the OS keychain, never on this path.
            if let Some(config_dir) = config_dir.as_ref() {
                state
                    .backend
                    .forge_accounts()
                    .initialize(config_dir.join("forge"));
            } else {
                log::warn!("app config dir unavailable; forge accounts stay in memory");
            }

            // Periodically revalidate stale owner/org avatars in the
            // background for as long as the process lives. Setup runs on the
            // main thread, outside any Tokio runtime. Spawn through Tauri's
            // runtime, never tokio::spawn directly here.
            let icon_service = Arc::clone(&state.icons);
            tauri::async_runtime::spawn(async move {
                icon_service.run_periodic_refresh().await;
            });

            // One-shot cleanup of disk caches (remote icons, repo info)
            // untouched for 30+ days. Blocking IO, so it runs off the main
            // thread and never delays first paint; failures only log.
            let cleanup_icons = Arc::clone(&state.icons);
            let cleanup_backend = Arc::clone(&state.backend);
            tauri::async_runtime::spawn_blocking(move || {
                let icons_removed =
                    cleanup_icons.prune_old_entries(icons::IconConfig::default().prune_after);
                let info_removed = cleanup_backend
                    .prune_remote_info_cache(git::REMOTE_INFO_PRUNE_AFTER);
                let stats_removed = cleanup_backend
                    .prune_history_stats_cache(git::HISTORY_STATS_PRUNE_AFTER);
                if icons_removed > 0 || info_removed > 0 || stats_removed > 0 {
                    log::info!(
                        "cache cleanup removed {icons_removed} icons, {info_removed} repo-info entries, {stats_removed} history stat files"
                    );
                }
            });

            // Persisted syntax themes must be active before the warm-up
            // snapshot is taken, otherwise the first diffs use defaults.
            commands::settings::apply_syntax_theme(&handle.state::<AppState>());

            launch.set_attribute(
                "setup_us",
                (setup_started.elapsed().as_micros() as u64).into(),
            );
            *state
                .launch
                .lock()
                .unwrap_or_else(std::sync::PoisonError::into_inner) = Some(launch);

            let mut rx = handle.state::<AppState>().backend.subscribe_invalidations();
            tauri::async_runtime::spawn(async move {
                use tauri::Emitter;
                loop {
                    match rx.recv().await {
                        Ok(event) => {
                            let _ = handle.emit("repository-invalidated", &event);
                        }
                        Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => continue,
                        Err(tokio::sync::broadcast::error::RecvError::Closed) => break,
                    }
                }
            });
            log::info!("setup complete");
            Ok(())
        })
        .on_window_event(|window, event| {
            // Flush the session document whenever the window goes away:
            // frontend saves are debounced, so the tail of recent changes
            // may exist only in the backend's in-memory copy. Idempotent,
            // so reacting to both events is safe.
            if matches!(
                event,
                tauri::WindowEvent::CloseRequested { .. } | tauri::WindowEvent::Destroyed
            ) {
                let state = window.app_handle().state::<AppState>();
                if let Err(error) = state.session.persist_current() {
                    log::error!("could not flush session on close: {error}");
                }
                let _ = state
                    .launch
                    .lock()
                    .unwrap_or_else(std::sync::PoisonError::into_inner)
                    .take();
                crate::telemetry_service::flush();
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::startup::app_launch_ready,
            commands::frontend_telemetry::telemetry_record_frontend,
            commands::repository::git_open_repository,
            commands::repository::git_close_repository,
            commands::repository::git_remove_repository,
            commands::repository::git_repository_snapshot,
            commands::repository::git_readme,
            commands::repository::git_read_worktree_image,
            commands::repository::git_read_worktree_text,
            commands::repository::git_init_repository,
            commands::repository::git_list_gitignore_templates,
            commands::repository::git_list_licenses,
            commands::repository::git_stash_list,
            commands::repository::git_open_diff,
            commands::queries::git_history_page,
            commands::queries::git_history_chart,
            commands::queries::git_open_graph,
            commands::queries::git_read_graph_range,
            commands::queries::git_commit_detail,
            commands::queries::git_file_at_revision,
            commands::queries::git_blame,
            commands::queries::git_list_branches_and_tags,
            commands::queries::git_branch_ahead_behind,
            commands::queries::git_read_diff_image,
            commands::queries::git_read_diff_range,
            commands::queries::git_read_diff_context,
            commands::queries::git_cancel_operation,
            commands::changes::git_status,
            commands::changes::git_stage_paths,
            commands::changes::git_unstage_paths,
            commands::changes::git_discard_changes,
            commands::changes::git_commit,
            commands::changes::git_amend_commit,
            commands::hooks::git_list_commit_hooks,
            commands::hooks::git_run_commit_hook_streamed,
            commands::hooks::git_read_commit_hook,
            commands::hooks::git_write_commit_hook,
            commands::mutations::git_create_branch,
            commands::mutations::git_delete_branch,
            commands::mutations::git_rename_branch,
            commands::mutations::git_create_tag,
            commands::mutations::git_delete_tag,
            commands::mutations::git_checkout,
            commands::mutations::git_reset,
            commands::workflows::git_merge,
            commands::workflows::git_merge_continue,
            commands::workflows::git_merge_abort,
            commands::workflows::git_operation_state,
            commands::workflows::git_resolve_conflict,
            commands::workflows::git_conflict_file,
            commands::workflows::git_start_rebase,
            commands::workflows::git_continue_rebase,
            commands::workflows::git_abort_rebase,
            commands::workflows::git_cherry_pick,
            commands::workflows::git_revert,
            commands::workflows::git_stash_push,
            commands::workflows::git_stash_pop,
            commands::remote_info::git_remote_repo_info,
            commands::remote_info::git_remote_repo_info_by_path,
            commands::remotes::git_list_remotes,
            commands::remotes::git_list_remotes_by_path,
            commands::remotes::git_add_remote,
            commands::remotes::git_remove_remote,
            commands::remotes::git_set_remote_url,
            commands::remotes::git_fetch,
            commands::remotes::git_push,
            commands::remotes::git_pull,
            commands::remotes::git_clone,
            commands::forge::forge_providers,
            commands::forge::forge_connections,
            commands::forge::forge_account,
            commands::forge::forge_begin_sign_in,
            commands::forge::forge_complete_sign_in,
            commands::forge::forge_cancel_sign_in,
            commands::forge::forge_sign_out,
            commands::forge::forge_list_orgs,
            commands::forge::forge_publish_repository,
            commands::forge::forge_list_notifications,
            commands::forge::forge_mark_notification_read,
            commands::forge::forge_mark_all_notifications_read,
            commands::forge::forge_resolve_subject_url,
            commands::forge::forge_list_issues,
            commands::forge::forge_list_pull_requests,
            commands::forge::forge_get_pull,
            commands::forge::forge_list_pull_reviews,
            commands::forge::forge_list_pull_commits,
            commands::forge::forge_list_pull_review_comments,
            commands::forge::forge_list_labels,
            commands::forge::forge_create_pull,
            commands::forge::forge_update_pull,
            commands::forge::forge_merge_pull,
            commands::forge::forge_list_check_runs,
            commands::forge::forge_get_check_run,
            commands::forge::forge_get_check_run_log,
            commands::forge::forge_list_workflow_runs,
            commands::forge::forge_list_commit_statuses,
            commands::forge::forge_search_issues,
            commands::forge::forge_search_pull_requests,
            commands::forge::forge_get_issue,
            commands::forge::forge_list_issue_comments,
            commands::forge::forge_list_issue_events,
            commands::forge::forge_create_issue_comment,
            commands::forge::forge_update_issue,
            commands::forge::forge_create_issue,
            commands::forge::forge_update_issue_comment,
            commands::forge::forge_delete_issue_comment,
            commands::forge::forge_repo_permissions,
            commands::highlight::highlight_code,
            commands::settings::settings_load,
            commands::settings::settings_set,
            commands::fonts::fonts_list,
            commands::editor::open_in_editor,
            commands::terminal::open_in_terminal,
            commands::file_manager::reveal_in_file_manager,
            commands::submodules::git_list_submodules,
            commands::submodules::git_add_submodule,
            commands::submodules::git_update_submodules,
            commands::worktrees::git_list_worktrees,
            commands::worktrees::git_create_worktree,
            commands::worktrees::git_remove_worktree,
            commands::worktrees::git_lock_worktree,
            commands::worktrees::git_unlock_worktree,
            commands::lfs::git_lfs_status,
            commands::lfs::git_lfs_smudge,
            commands::icons::icon_resolve,
            commands::icons::icon_refresh,
            commands::icons::git_repo_icon,
            commands::icons::git_repo_icon_by_path,
            commands::session::session_load,
            commands::session::session_save,
            commands::session::session_repositories,
        ])
        .on_page_load(|webview, payload| {
            if webview.label() != "main"
                || !matches!(
                    payload.event(),
                    tauri::webview::PageLoadEvent::Finished
                )
            {
                return;
            }
            // The frontend reveals the window once the theme is applied and
            // the first frame has committed, so the pre-render page never
            // becomes visible. This is the fallback for a frontend that never
            // gets that far (bundle failure, crash before render): without it
            // the window would stay hidden with nothing on screen to explain
            // why.
            let window = webview.window();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(std::time::Duration::from_secs(3)).await;
                if !matches!(window.is_visible(), Ok(true)) {
                    let _ = window.show();
                }
            });
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

fn external_navigation_plugin<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R> {
    use tauri_plugin_opener::OpenerExt;

    tauri::plugin::Builder::<R>::new("external-navigation")
        .on_navigation(|webview, url| {
            let is_internal_host = matches!(
                url.host_str(),
                Some("localhost") | Some("127.0.0.1") | Some("tauri.localhost") | Some("::1")
            );

            let is_internal = url.scheme() == "tauri" || is_internal_host;

            if is_internal {
                return true;
            }

            let is_external_link = matches!(url.scheme(), "http" | "https" | "mailto" | "tel");

            if is_external_link {
                log::info!("opening external link in system browser: {}", url);
                let _ = webview.opener().open_url(url.as_str(), None::<&str>);
                return false;
            }

            true
        })
        .build()
}
