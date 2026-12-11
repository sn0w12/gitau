# Repository guidelines

## Project overview

gitau is a cross-platform Git desktop client: a Tauri 3 (alpha) shell (Rust workspace) plus a React 19 frontend. Git work happens entirely in Rust (libgit2 + gitoxide); the frontend never shells out to the git CLI.

The repo is an npm workspace: `packages/desktop/` is the Vite frontend and Tauri build target, `packages/mcp/` is the MCP harness, `packages/dnd/` is the local headless drag-and-drop package (`@gitau/dnd`), and the root `package.json` owns the shared tooling and scripts.

- `crates/git/` is the pure-Rust git engine library: status, diff, history, remotes, mutations; dual engines (`git2` 0.21 as reference/mutation engine, `gix` 0.87 for fast reads).
- `crates/highlight/` owns syntect grammar and theme handling for diff sections and markdown fences.
- `crates/icons/` owns remote owner icon caching and worktree image sniffing.
- `crates/language/` owns Linguist-style worktree language detection, shares, and display colors.
- `crates/fs-util/` holds the atomic-write and cache-key helpers shared by the disk caches.
- `crates/tauri/` holds the Tauri commands and app setup, bridging webview ↔ backend over IPC (~52 registered commands).
- Webview runtime: Tauri 3 selects it through a runtime crate rather than a `tauri` feature. Linux builds depend on `tauri-runtime-cef` (bundled Chromium) under `[target.'cfg(target_os = "linux")'.dependencies]`; every other target depends on `tauri-runtime-wry` (the system webview). `crates/tauri/src/lib.rs` picks the runtime with the cfg-gated `runtime_attrs()`, and `crates/tauri/src/main.rs` carries the CEF helper entry point on Linux.

## Architecture and data flow

```
React UI (packages/desktop/src/)
  → BackendClient (packages/desktop/src/lib/backend/transport/client.ts)   ← wraps generated command client
    → invokeCommand (packages/desktop/src/lib/backend/transport/invoke.ts) → Tauri IPC
      → #[tauri::command] fns (crates/tauri/src/commands/) → Backend facade (crates/git/src/application/backend.rs)
        → engines/git2 | engines/gix → repository on disk
```

- Frontend state: TanStack Store singletons in `packages/desktop/src/stores/` (not zustand/redux), each exporting a `store` const, plain action functions, and selectors. Data fetching: TanStack Query v5. Routing: TanStack Router, one memory-history router per app tab, each built from a fresh route tree (`packages/desktop/src/routes/route-tree.tsx:createTabRouteTree`) because routers mutate their route nodes. Never share or cache route trees. Hidden tabs stay mounted via React `<Activity>` boundaries (`packages/desktop/src/components/active-tab-host.tsx`).
- Result discipline: every `BackendClient` method returns `Result<T> = {ok:true,value} | {ok:false,error}` and never rejects. Unwrap with `expectOk()` only at react-query boundaries (queryFn / mutation callbacks).
- Backend errors: `GitError` enum (`crates/git/src/error/mod.rs`, thiserror, no anyhow) serializes to `{code, message, retryable, detail}` with stable camelCase codes; commands return `CommandResult<T> = Result<T, SerializedError>`. Long ops take a `CancellationToken`; cancel explicitly with `git_cancel_operation`.
- Mutations: the shared `useRepoWrite` hook sends `expectedGeneration` from the snapshot query (optimistic concurrency vs backend generation counter); invalidation goes through centralized scopes in `packages/desktop/src/lib/backend/mutations/invalidation.ts`. No optimistic writes to status/history; the backend is source of truth.
- Push invalidation: the backend emits the `repository-invalidated` Tauri event, listened once in `packages/desktop/src/components/providers/app-services-provider.tsx`, which marks diff sessions stale and invalidates all repo data.
- Streaming diff: `git_open_diff` returns an operation id and pumps events over a Tauri `Channel<DiffEvent>`; session lifecycle in `packages/desktop/src/lib/backend/streams/diff-session*.ts`.

## Key directories

| Path                               | Purpose                                                                                                                                                                                                           |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/desktop/src/stores/`     | TanStack Store singletons: `app-store` (tabs), `repository-store` (repos keyed by durable path), `settings-store`, `operation-store` (op lifecycle), `theme-store`, `tab-runtime` (per-tab non-persisted runtime) |
| `packages/desktop/src/lib/`        | Framework-free core: `backend/` (whole Rust bridge, generated `protocol.ts` + `transport/commands.generated.ts`), `routing/`, `bootstrap/`, `diff/`, `settings/settings.generated.ts` (generated)                 |
| `packages/desktop/src/hooks/`      | One concern per file, kebab-case `use-*.ts` (e.g. `repositories/use-repository-queries.ts`)                                                                                                                       |
| `packages/desktop/src/contexts/`   | Minimal: services, per-tab id, promise-queued confirm dialog, tab title                                                                                                                                           |
| `packages/desktop/src/components/` | Feature folders (`repo/`, `diff/`, `settings/`, `titlebar/`) + generic `ui/` primitives (shadcn/coss over Base UI)                                                                                                |
| `packages/desktop/src/routes/`     | Page components + `route-tree.tsx`                                                                                                                                                                                |
| `packages/desktop/tests/`          | Vitest suite mirroring `packages/desktop/src/`: `lib/`, `stores/`, `components/`, `hooks/`                                                                                                                        |
| `packages/mcp/src/`                | MCP harness: isolated app launch, CDP UI driver, React Scan and telemetry tools                                                                                                                                   |
| `packages/dnd/`                    | Headless drag-and-drop package (`@gitau/dnd`): Base UI-style parts, sortable groups, pointer sensor, axis/bounds modifiers, FLIP animations, live region. Consumed as TS source through the workspace symlink     |
| `crates/git/src/`                  | `api/` (DTOs), `application/backend.rs` (facade), `domain/`, `engines/{git2,gix}/`, `error/`, `runtime/` (scheduler/cache/watcher/cancellation), `streaming/`                                                     |
| `crates/highlight/src/`            | Syntect grammar and theme registry, snippet highlighter, chunked section highlighter over a neutral line model                                                                                                    |
| `crates/icons/src/`                | Remote owner icon resolution and disk cache, HTTP fetcher, image sniffing and data-URL encoding                                                                                                                   |
| `crates/language/src/`             | Linguist-style classifier and color table, worktree byte-share walk, sample corpus                                                                                                                                |
| `crates/fs-util/src/`              | Atomic writes, filesystem-safe cache keys, and FNV hashing                                                                                                                                                        |
| `crates/contract/`                 | Source parser and emitter for `protocol.ts` and `transport/commands.generated.ts`; the freshness and reachability tests live here                                                                                 |
| `crates/tauri/src/`                | `lib.rs` (builder + command registration), `state.rs`, `commands/*`, `session.rs`, `settings/`                                                                                                                    |

## Development commands

```bash
npm install
npm run tauri dev -- --config crates/tauri/tauri.dev.conf.json   # desktop app, dev icon
npm run dev              # frontend only, port 3000 (strict)
npm run build            # vite build (frontend)
npm run build:scan       # vite build with react-scan overlay
npm run tauri build      # installer bundle, release icon
npm run tauri:scan       # release bundle with react-scan overlay
npm run icons            # regenerate the icon sets from images/icons/*.png

# Gates. just ci (node scripts/ci.mjs) runs them scheduled: the four frontend
# gates and rustfmt run concurrently, the cargo gates serialize on the build
# lock. Same checks as CI, minus cargo check (clippy repeats it) and with
# cargo nextest when it is installed.
just ci                    # every gate, concurrent, summary table + test counts
just ci --changed          # only gates whose paths changed vs HEAD
just ci --gate lint        # one gate or prefix: fmt, lint, types, test, check
just ci --verbose          # stream output live instead of buffering it
just ci-serial             # the gates one after another, for bisecting

# The same gates on their own:
npm run format:check       # oxfmt --check
npm run lint               # oxlint
npm run typecheck          # tsc --noEmit
npm test                   # desktop + package vitest suites
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

Regenerate the settings TS contract after changing the Rust settings schema:

```bash
cargo run -p gitau --bin export_settings --features devtools   # rewrites packages/desktop/src/lib/settings/settings.generated.ts
cargo run -p contract --bin export_contract                    # rewrites protocol.ts and commands.generated.ts
```

Benchmarks: `cargo bench --workspace` (Criterion; git benches in `crates/git/benches/`, with the highlighter and language benches in their own crates).

## Code conventions and common patterns

### Formatting

oxfmt-enforced, match manually: double quotes, semicolons, 4-space indent, printWidth 80, ES5 trailing commas, sorted imports (packages, then `@/…`, relative last). Rust: default rustfmt, clippy denies warnings.

### Comments

Default is no comment. The right number of comments for most code is zero, and "explain the why" is not on its own a reason to write one. A comment is allowed only when the code is correct but a competent reader would otherwise misread it, misuse the API, or "fix" it into a bug, and the comment names a concrete constraint the code cannot express. Examples that qualify:

- A required ordering: flush before rename so a crash can't truncate.
- An invariant: this list is sorted by start offset.
- A guard tied to a measured value: hidden tabs report 0x0.
- An external contract: output matches libgit2's xdiff; the serializer reads camelCase.
- A library behavior invisible at the call site: the library copies values and drops accessors.

The words why, workaround, quirk, and rationale are not loopholes. Delete every comment you can, then delete the rest unless its absence would cause a real bug or misread.

Never add these:

- Restating the name or the next line: `/// Tunables for the icon service`, `// Re-render when runtimes are created/disposed`.
- Usage/condition docs on props, fields, constants: `/** Present when X */`, `/** Used by the fetch button */`, `/** Whether this panel is visible */`.
- Styling/intent narration on class constants (`TRIGGER_EXTRAS`, `KIND_ROW_CLASS`); the Tailwind string says what it does.
- Section banners and dividers: `// NAVIGATION`, `// ---- internals ----`.
- Narrating what a readable guard already says, including its downstream consequence: `interactive: conclusion !== "skipped"` needs no `// A skipped check has no job, so the API 404s`. The condition is the whole story.
- Changelog-style or speculative notes ("will be used later" prose) without a concrete contract.

`///` rustdoc follows the same rule: document public API only where it adds semantics beyond the signature, such as invariants, defaults, and failure behavior; omit it when it would just restate the item name. Vendored directories (`packages/desktop/src/components/ui/`) keep their upstream comments untouched.

When editing code whose comment you invalidate (renamed threshold, changed ladder, moved file path), fix the comment in the same change; stale why-comments are worse than none.

### TypeScript

strict mode plus `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`; use `import type` for type-only imports. Alias `@/*` → `packages/desktop/src/*`.

### Frontend patterns

- Named-export function components everywhere (no default exports). Hooks live above any early return (fixed hook order).
- Command names and wire args live only in the generated `packages/desktop/src/lib/backend/transport/commands.generated.ts`; `packages/desktop/src/lib/backend/protocol.ts` is generated too. Never hand-edit either. Every `#[tauri::command]` needs a wrapper in `client.ts`; `cargo test -p contract` fails when one is unreachable.
- Queries via `queryOptions()` factories (`packages/desktop/src/lib/backend/queries/repository-queries.ts`) + structured keys (`query-keys.ts`); `useQuery` hooks guard with `hasValidRepoId(repoId)` before calling the backend.
- Store ownership: durable tab data → `appStore`; repo set → `repositoryStore` (keyed by path); ephemeral per-tab UI → `tab-runtime.ts`; op tracking → `operationStore`. Setters return unchanged state when nothing changed.
- Drag and drop uses `@gitau/dnd` (`Dnd.Root`, `Dnd.SortableGroup`, `Dnd.Sortable`). Groups use `axis` `x`, `y`, or `grid`. Add `data-dnd-no-drag` to action buttons inside a draggable row.
- Errors surfaced via `toastError(title, error)` (`packages/desktop/src/lib/toast-error.ts`); destructive actions go through `useConfirm()`.
- Form controls: label through `Field` + `FieldLabel` (never hand-wire `Label htmlFor` + `id`); a dialog that submits wraps `DialogPanel` + `DialogFooter` in `<Form className="contents">` with the confirm button `type="submit"`. Dialog options that apply on confirm are `Checkbox`; settings rows that apply immediately are `Switch`.
- Never use html titles, never use custom font sizes.

### Critical invariants

- `repoId` is ephemeral/process-local; the repo path is durable. Never persist `repoId`; route loaders `throw redirect(...)` to rewrite stale persisted ids.
- `getSetting`/`setSetting` throw before settings init; bootstrap order in `packages/desktop/src/main.tsx` is load-bearing (settings → theme engine → render).
- Generated files are never hand-edited: `packages/desktop/src/lib/settings/settings.generated.ts`, `packages/desktop/src/lib/backend/protocol.ts`, and `packages/desktop/src/lib/backend/transport/commands.generated.ts` (freshness tests fail if stale). Don't recreate the scaffold-era `routeTree.gen.ts`; routing here is code-based.

### Rust patterns

- Commands are thin: `#[tauri::command] async fn git_xxx(state: SharedState<'_>, …) -> CommandResult<T>` delegating to `state.backend.<method>(…).map_err(to_serialized)`; register in the flat `generate_handler!` list in `crates/tauri/src/lib.rs`. Git ops prefixed `git_`; settings/session/icon commands unprefixed.
- Serde enums sent over IPC (tagged events like `DiffEvent`/`CloneEvent`, error wire shapes) need both `rename_all = "camelCase"` AND `rename_all_fields = "camelCase"`: the first only renames variant names, so fields would hit the frontend as snake_case and read back as `undefined` with no error.
- Blocking git work goes through the scheduler (`runtime/scheduler.rs`, semaphore-bounded → `spawn_blocking`). In-app tasks use `tauri::async_runtime::{spawn, spawn_blocking}`, never raw `tokio::spawn` in setup.
- Engine parity is tested: gix results must equal the git2 reference (`crates/git/tests/{status_parity,diff_parity}.rs`). The only `std::process::Command` usage is running repo hooks after commit/merge.

## Anti-slop

Every word written in this repo follows this: comments, markdown docs, commit messages, PR descriptions.

- Em dashes are out, including en dashes and hyphens doing a dash's job. End the sentence or use a comma.
- Straight quotes only, never curly.
- Plain verbs win: use, change, help. Not utilize, leverage, facilitate.
- Retired vocabulary: crucial, seamless, robust, comprehensive, showcase, foster, delve, pivotal, testament, landscape (abstract sense). Reaching for one means the point isn't made yet.
- Cut filler: "in order to" is "to", "due to the fact that" is "because", "it is important to note that" is deleted outright.
- Keep sentences active and name the actor. An adverb propping up a weak verb gets replaced by a number ("significantly faster" becomes "2.4x faster").
- Describe mechanisms, not vibes. "Preserves scroll position across tab switches" beats "feels buttery smooth".
- No bold-label spam, no title-cased headings in markdown, no decorative emoji, no forced groups of three, no "not just X but Y".

## Important files

- `packages/desktop/src/main.tsx`: async bootstrap (settings → session restore → theme → render); failure renders `BootstrapError`.
- `scripts/ci.mjs`: the gate registry and scheduler behind `just ci`. A gate's `lock` decides scheduling, `null` runs concurrently and `"cargo"` serializes on the build lock. `tests` names the runner whose output gets tallied into the passed/skipped/failed counts.
- `packages/desktop/src/lib/backend/transport/client.ts`: typed backend client; wraps the generated command client with ergonomic method names.
- `packages/desktop/src/lib/backend/protocol.manual.ts`: frontend-owned protocol shapes (session document, `SyntaxStyle`) re-exported by the generated protocol.
- `packages/desktop/src/lib/bootstrap/app-runtime.ts`: process-wide `{backend, queryClient}` singleton (`resetAppRuntime()` for tests).
- `packages/desktop/src/routes/route-tree.tsx`: per-tab route tree factory; loaders handle title/badge, repo binding, stale-id redirects.
- `packages/desktop/src/components/providers/app-services-provider.tsx`: context provider and sole listener of `repository-invalidated`. Must export only the component or HMR Fast Refresh breaks.
- `crates/tauri/src/lib.rs`: plugin wiring and all command registrations. `crates/tauri/src/state.rs` defines `AppState { backend, settings, session, icons }`.
- `crates/git/src/application/backend.rs`: the `Backend` facade every command delegates to.
- `crates/tauri/tauri.conf.json`: devUrl port 3000, `beforeBuildCommand: npm run build`.
- `crates/tauri/tauri.dev.conf.json` / `tauri.preview.conf.json` / `tauri.scan.conf.json`: overrides merged with `tauri --config`. Dev swaps the bundle icon to `icons/dev/*`; preview swaps to `icons/preview/*` and points the updater at the rolling `preview` release; scan switches `beforeBuildCommand` to `npm run build:scan` and drops updater artifacts for a local react-scan bundle. Base `tauri.conf.json` stays stable: `icons/*` plus the `releases/latest` endpoint.
- `scripts/generate-icons.mjs`: rebuilds the icon sets from `images/icons/*.png` and rewrites each `icon.ico` largest-frame-first. Tauri embeds ICO entry 0 as the window icon, and `tauri icon` writes a 16px first frame, which Windows upscales into a blurry taskbar icon.
- `packages/desktop/components.json`: coss registry config; add primitives via `npx shadcn@latest add @coss/button` into `packages/desktop/src/components/ui/`.

## Runtime and tooling preferences

- npm is the package manager (`package-lock.json`, CI uses `npm ci`). The root is a workspace holding `packages/desktop`, `packages/mcp`, and `packages/dnd`; package deps live beside each package, shared tooling stays at the root.
- Node LTS, Rust 1.95+ (workspace `rust-version = "1.95"`; the Tauri 3 alpha requires it; the git crate uses edition 2024).
- Lint/format: oxlint + oxfmt, not ESLint/Prettier (VS Code defaults to the oxc extension, Prettier disabled). oxlint `correctness` rules are errors; React purity/immutability/exhaustive-deps warnings exist, so don't add code that trips them.
- Tailwind CSS v4 CSS-first (no tailwind.config): theme tokens in `packages/desktop/src/styles.css`, dark mode is a `.dark` class on `<html>` via theme-store. Icons: lucide-react.
- Release builds run through the GitHub Actions tag workflow (`v*.*.*`) using tauri-action; bundles nsis/msi/dmg/appimage/deb.
- Preview builds run through `.github/workflows/preview.yml`, triggered by a manual dispatch or a prerelease tag (`v*.*.*-*`). `just bump preview` cuts the tag: it moves to `X.Y.(Z+1)-preview.1`, or bumps the counter when already on `X.Y.Z-preview.N`. Each build injects the tag version via `--config` and publishes a tagged prerelease, then mirrors its `latest.json` onto the rolling `preview` release. Only apps whose updater endpoint is the preview channel poll it; stable builds read `releases/latest`, which GitHub keeps free of prereleases.

## Testing and QA

- Frontend: Vitest 4, tests only in `packages/desktop/tests/**/*.test.{ts,tsx}` (never colocated in `src/`); the tree mirrors `packages/desktop/src/`. Config lives in the `test:` key of `packages/desktop/vite.config.ts`, no separate vitest config. The `packages/dnd` suite lives in `packages/dnd/test/` with its own `vitest.config.ts`; root `npm test` runs both.
- DOM tests opt in per file with a `// @vitest-environment jsdom` docblock (default env is node).
- Mocks: do not mock `@tauri-apps/api/core` directly. Build fake `BackendClient` objects returning `Result<T>` unions and inject by mocking the services context:
    ```ts
    vi.mock("@/contexts/services-context", () => ({
        useAppServices: () => ({ backend: fakeBackend }),
    }));
    ```
    Settings seeded via exported `seedSettingsForTests(...)`; stores reset via `appStore.setState(...)`; `resetAppRuntime()` between runtime tests.
- Rust: integration tests in `crates/git/tests/` (shared `TestRepo` helper builds real temp repos via git2 in `tests/common/mod.rs`); unit tests inline `#[cfg(test)]` in every crate; freshness tests guard `settings.generated.ts` and the generated command contract.
- Coverage: no coverage tooling configured; PRs must pass the full gate list under Development commands.
