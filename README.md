# gitau

A cross-platform Git desktop client.

![app-image](./images/repo-page.png)

## Layout

- `apps/desktop`: React 19 frontend built by Vite, the target for Tauri dev and release builds.
- `apps/mcp`: MCP harness that launches an isolated app instance and drives its UI.
- `crates`: Rust workspace holding the git engine, Tauri shell, and supporting crates.

The root `package.json` is an npm workspace covering both apps. `npm install` at the root installs everything.

## Install

Download the installer for your platform from the GitHub [Releases page](https://github.com/sn0w12/gitau/releases/latest), or on Linux and macOS run:

```bash
curl -fsSL https://raw.githubusercontent.com/sn0w12/gitau/master/scripts/install.sh | sh
```

## Development

### Requirements

- Node LTS
- Rust 1.95+
- The platform dependencies from the [Tauri prerequisites guide](https://tauri.app/start/prerequisites/).

### Optional

- [Just](https://github.com/casey/just)

### Commands

```bash
npm install
just dev    # npm run tauri dev -- --config crates/tauri/tauri.dev.conf.json
just build  # npm run tauri build
```

Run the full gate set before opening a pull request:

```bash
just ci
```

or

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
cargo fmt --all --check
cargo check --workspace --all-targets
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

After changing the Rust settings schema, regenerate the frontend settings
contract:

```bash
just settings # cargo run -p gitau --bin export_settings --features devtools
```
