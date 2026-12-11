//! Regenerates the frontend settings contract at
//! `packages/desktop/src/lib/settings/settings.generated.ts` from the builtin schema.
//!
//! Usage: `cargo run -p gitau --bin export_settings --features devtools`
//!
//! Lives in `dev-bin/` instead of `src/bin/` so the tauri bundler never
//! treats this dev tool as an app binary (tauri-apps/tauri#15325).

fn main() {
    let manifest_dir = env!("CARGO_MANIFEST_DIR");
    let path = std::path::Path::new(manifest_dir).join(gitau_lib::settings::GENERATED_TS_PATH);
    std::fs::write(&path, gitau_lib::settings::typescript_contract())
        .unwrap_or_else(|error| panic!("failed to write {}: {error}", path.display()));
    println!("wrote {}", path.display());
}
