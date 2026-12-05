set dotenv-load := false
set default-list

[windows]
set shell := ["pwsh", "-NoLogo", "-Command"]

# sharun_cef.rs downloads quick-sharun.sh from a fork that still points
# anylinux.c and gtk-class-fix.c at upstream main, which 404s
# (tauri-apps/tauri#16204). Pin both to the last commit the fork merged.
export ANYLINUX_LIB_SOURCE := 'https://raw.githubusercontent.com/pkgforge-dev/Anylinux-AppImages/d1bb26882eded9576bb0760aeb848179bbf64e9b/useful-tools/lib/anylinux.c'
export GTK_CLASS_FIX_SOURCE := 'https://raw.githubusercontent.com/pkgforge-dev/Anylinux-AppImages/d1bb26882eded9576bb0760aeb848179bbf64e9b/useful-tools/lib/gtk-class-fix.c'
# Ship no GPU drivers; forward GL/EGL to the host so NVIDIA and AMD drivers work
export USE_HOST_DRIVERS_EXPERIMENTAL := '1'

# [-g|--gate <ids>] [-s|--skip <ids>] [--with-check] [--changed] [--base <ref>] [-j|--jobs <n>] [-v|--verbose] [--no-nextest] [--list] [-h|--help]
[group('ci')]
ci *args:
    node scripts/ci.mjs {{ args }}

[group('ci')]
check:
    npm run typecheck
    cargo check --workspace --all-targets
    just --fmt --check

[group('ci')]
fmt:
    cargo fmt --all
    npm run format
    just --fmt

[group('ci')]
lint:
    npm run lint
    cargo clippy --workspace --all-targets -- -D warnings

[group('ci')]
lint-fix:
    npm run lint:fix
    cargo clippy --fix --workspace --all-targets -- -D warnings

[group('dev')]
dev:
    npm run tauri dev -- --config crates/tauri/tauri.dev.conf.json

[group('dev')]
dev-workspace:
    npm run tauri dev -- --config crates/tauri/tauri.dev.conf.json -- -- --session "{{ justfile_directory() }}/.dev-workspace/session.json"

# Rebuild the fixture repos, then launch on the generated screenshot session
[env('GITAU_SCREENSHOTS', '1')]
[group('dev')]
screenshots:
    node scripts/create-screenshot-workspace.mjs
    npm run tauri dev -- --config crates/tauri/tauri.dev.conf.json -- -- --session "{{ justfile_directory() }}/.screenshot-workspace/session.json"

[group('build')]
build:
    npm run tauri build

[group('build')]
build-scan:
    npm run tauri build -- --config crates/tauri/tauri.scan.conf.json

[group('build')]
icons:
    npm run icons

# <filter> [--bench <name>] [--no-run] [--features <features>]
[group('perf')]
bench *args:
    cargo bench --workspace {{ args }}

# [dev|release|<log-file>] [out.json]
[group('perf')]
trace *args="release":
    node scripts/boot-trace.mjs {{ args }}

[group('settings')]
settings:
    cargo run -p gitau --bin export_settings --features devtools

# [patch|minor|major|preview|x.y.z] [--dry-run] [--push] [--no-commit] [--no-tag]
[group('release')]
bump *args='patch':
    node scripts/version.mjs {{ args }}
