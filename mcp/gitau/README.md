# gitau MCP

An MCP server that launches gitau in an isolated data root and lets an agent
inspect and drive the real UI. It is the desktop-app equivalent of the `browse`
MCP: snapshot the accessibility tree, click, fill, type, press keys, scroll,
screenshot, evaluate JavaScript, inspect React Scan renders, and read
telemetry captured from the current isolated session.

## Isolation

The launch uses the app's `--data-dir <root>` flag, which redirects every
persistent path into the root:

- `config/settings.json`, `config/session.json`, `config/forge/`
- `cache/` for font, icon, repo-info, and history-stat caches
- `logs/`
- a dedicated WebView2 user data folder under `webview/`

The harness also sets:

- `GIT_CONFIG_GLOBAL` to an isolated gitconfig with a test identity and
  `commit.gpgsign = false`, plus `GIT_CONFIG_NOSYSTEM=1`
- `GITAU_TELEMETRY_URL` to a local HTTP sink owned by the MCP process
- a memory-only forge token store, so the app cannot read or overwrite the
  user's OS keychain entries

Repositories come from `scripts/create-dev-workspace.mjs` under `workspace/`.
The default session opens `03-dirty-conflicted`. No path from the user's
session, settings, caches, or repositories is read or written.

The isolated app's telemetry is enabled, but every batch is posted to the local
sink and never reaches the network. Telemetry tools only read batches captured
from this session.

The root defaults to `%TEMP%/gitau-mcp` (or `$TMPDIR/gitau-mcp`). Override it
with `GITAU_MCP_ROOT` if needed. If another MCP process already owns the root,
the new process uses a `-<pid>` suffix instead of sharing it.

## Layout

```text
mcp/gitau/
  src/
    index.ts                 MCP entry and tool registration
    config.ts                repo root and data root
    app/
      isolated-app.ts        lifecycle, status, React Scan, telemetry tools
      launcher.ts            Vite and Tauri spawn
      fixtures.ts            dev workspace fixtures and session shape
      settings.ts            isolated settings/session/gitconfig
    cdp/
      client.ts              WebSocket CDP client
      actions.ts             snapshot, click, fill, type, press, scroll, screenshot
      snapshot.ts            accessibility tree and refs
      keys.ts                key/chord parser
    process/run.ts           process, port, and HTTP helpers
    react-scan/controller.ts React Scan status, focus, report, options
    telemetry/
      local-sink.ts          local telemetry receiver and span flattener
      session-telemetry.ts   consent, status, batches, spans, wait
    tools/
      lifecycle.ts
      ui.ts
      react-scan.ts
      telemetry.ts
      result.ts
```

TypeScript runs directly on Node 24. There is no build step.

## Setup

```sh
npm install --prefix mcp/gitau
```

Register it with OpenCode from the repository root:

```sh
opencode mcp add gitau -- node mcp/gitau/src/index.ts
```

The repository already contains that registration in `opencode.json`.

## First launch

```text
launch({ reset: true })
wait_ready({ timeoutMs: 55000 })
```

`launch` returns as soon as the window process is spawned. The first run
compiles Rust and can take longer than one `wait_ready` window; call
`wait_ready` again or poll `status` if it returns `phase: "starting"`.

Pass `reactScan: true` to launch with the React Scan overlay and instrumentation
enabled. It is off by default so screenshots and timings reflect the app.

## Tools

### Lifecycle and UI

| Tool         | Use                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------ |
| `launch`     | Start the isolated app. `reset` deletes root and fixtures first; `reactScan` enables React Scan. |
| `wait_ready` | Wait for the window and the Tauri bridge.                                                        |
| `status`     | Running state, phase, ports, PID, fixtures, React Scan flag, log paths.                          |
| `stop`       | Stop the app, Vite, and the local telemetry sink. `removeData` deletes the root.                 |
| `logs`       | Tail the app, Tauri, and Vite logs.                                                              |
| `fixtures`   | List the fixture repositories.                                                                   |
| `snapshot`   | Accessibility tree with `e12` refs for interactive elements.                                     |
| `click`      | Click by ref, CSS selector, or visible text.                                                     |
| `hover`      | Move the pointer over an element.                                                                |
| `fill`       | Replace an input value through the native setter.                                                |
| `type`       | Focus and insert text; optionally press Enter.                                                   |
| `press`      | Send a key or chord such as `Mod+K`, `Escape`, `ArrowDown`.                                      |
| `scroll`     | Wheel scroll or jump to top/bottom of the nearest scroller.                                      |
| `screenshot` | Capture the window or an element as PNG.                                                         |
| `eval`       | Evaluate JavaScript in the page for inspection.                                                  |
| `wait_for`   | Wait for text, a selector state, or a delay.                                                     |

### React Scan

| Tool                | Use                                                                                                |
| ------------------- | -------------------------------------------------------------------------------------------------- |
| `react_scan_status` | Availability, active options, pause state, and toolbar presence.                                   |
| `react_scan_focus`  | Focus an element's nearest React component so subsequent commits are recorded.                     |
| `react_scan_report` | Components sorted by total render time, with counts and change counts.                             |
| `react_scan_set`    | Toggle `enabled`, `showToolbar`, `trackUnnecessaryRenders`, `log`, `showFPS`, and animation speed. |
| `react_scan_reset`  | Clear the report and restart instrumentation.                                                      |

To collect a report: launch with `reactScan: true`, call `react_scan_focus`,
perform UI actions, then call `react_scan_report`.

### Local telemetry

| Tool                | Use                                                                |
| ------------------- | ------------------------------------------------------------------ |
| `telemetry_status`  | Consent state, frontend pending spans, sink batch and byte counts. |
| `telemetry_set`     | Enable or disable telemetry consent in the isolated app.           |
| `telemetry_batches` | Raw batches captured by the local sink, newest first.              |
| `telemetry_spans`   | Flattened spans sorted by duration, optionally filtered by name.   |
| `telemetry_errors`  | Batch and span error records.                                      |
| `telemetry_clear`   | Drop captured batches without changing consent.                    |
| `telemetry_flush`   | Flush the app's frontend span buffer to the backend immediately.   |
| `telemetry_wait`    | Wait for the sink to receive the next batch.                       |

The backend batches on a 15 second timer. Use `telemetry_flush` then
`telemetry_wait` to avoid waiting for the next tick manually.

## Typical loop

```text
launch({ reset: true, reactScan: true })
wait_ready()
snapshot({ interactive: true })
click({ ref: "e12" })
snapshot({ find: "Commit summary" })
fill({ ref: "e21", value: "test commit" })
press({ key: "Mod+K" })
wait_for({ selector: "[role=dialog]" })
react_scan_focus({ selector: "[data-slot='tabs-strip']" })
click({ text: "History" })
react_scan_report({ limit: 20 })
telemetry_flush()
telemetry_wait({ timeoutMs: 25000 })
telemetry_spans({ limit: 20 })
screenshot({ path: "C:/tmp/gitau-mcp.png" })
stop({ removeData: true })
```

## Notes

- Vite runs on a free loopback port with a generated Tauri config, so it does
  not collide with a normal dev server on port 3000.
- React Scan is disabled unless `launch` is called with `reactScan: true`.
- `eval` is a raw JavaScript escape hatch. Use it for inspection. The app
  process still has normal filesystem permissions; the isolation guarantee is
  about app state, settings, session, caches, fixtures, keychain tokens, and
  telemetry, not a sandbox around arbitrary code.
- The current launcher targets Windows/WebView2 remote debugging. Linux uses
  the CEF runtime, which exposes a different debugging flag and is not wired up
  yet.
- Smoke test:

    ```sh
    node mcp/gitau/test-client.ts
    ```
