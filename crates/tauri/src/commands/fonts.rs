use std::collections::BTreeSet;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock};

use crate::commands::CommandResult;

static FONT_FAMILIES: Mutex<Option<Vec<String>>> = Mutex::new(None);
static FONT_CACHE_PATH: OnceLock<PathBuf> = OnceLock::new();
static REFRESH_SCHEDULED: AtomicBool = AtomicBool::new(false);

pub fn initialize_cache(path: PathBuf) {
    let _ = FONT_CACHE_PATH.set(path);
}

/// Families installed on this machine, used as the choices for the font
/// settings. Enumeration touches every font file, so a disk copy is served
/// immediately and one background refresh keeps it current without blocking
/// the first Settings visit after a launch.
#[tauri::command]
pub async fn fonts_list() -> CommandResult<Vec<String>> {
    if let Some(cached) = memory() {
        schedule_refresh();
        return Ok(cached);
    }

    if let Some(path) = FONT_CACHE_PATH.get() {
        if let Some(cached) = load_cached(path) {
            *FONT_FAMILIES.lock().unwrap() = Some(cached.clone());
            schedule_refresh();
            return Ok(cached);
        }
    }

    let families = enumerate().await;
    *FONT_FAMILIES.lock().unwrap() = Some(families.clone());
    if let Some(path) = FONT_CACHE_PATH.get() {
        store_cached(path, &families);
    }
    Ok(families)
}

fn memory() -> Option<Vec<String>> {
    FONT_FAMILIES.lock().unwrap().clone()
}

async fn enumerate() -> Vec<String> {
    tauri::async_runtime::spawn_blocking(installed_font_families)
        .await
        .unwrap_or_else(|error| {
            log::warn!("system font enumeration failed: {error}");
            Vec::new()
        })
}

/// Refreshes the list once per process, after the caller already got its
/// answer, so newly installed fonts are picked up on the next read or launch.
fn schedule_refresh() {
    if REFRESH_SCHEDULED.swap(true, Ordering::AcqRel) {
        return;
    }
    tauri::async_runtime::spawn(async {
        let families = enumerate().await;
        if families.is_empty() {
            return;
        }
        *FONT_FAMILIES.lock().unwrap() = Some(families.clone());
        if let Some(path) = FONT_CACHE_PATH.get() {
            store_cached(path, &families);
        }
    });
}

fn load_cached(path: &Path) -> Option<Vec<String>> {
    let raw = std::fs::read(path).ok()?;
    let families: Vec<String> = serde_json::from_slice(&raw).ok()?;
    (!families.is_empty()).then_some(families)
}

fn store_cached(path: &Path, families: &[String]) {
    if families.is_empty() {
        return;
    }
    if let Some(dir) = path.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    let Ok(raw) = serde_json::to_vec(families) else {
        return;
    };
    if let Err(error) = std::fs::write(path, raw) {
        log::warn!(
            "font list cache write failed at {}: {error}",
            path.display()
        );
    }
}

fn installed_font_families() -> Vec<String> {
    let mut database = fontdb::Database::new();
    database.load_system_fonts();

    let mut families = BTreeSet::new();
    for face in database.faces() {
        // fontdb stores every localized family name; prefer the English
        // (ASCII) one, which is what CSS family lookups match. Vertical
        // variants carry an `@` prefix.
        let name = face
            .families
            .iter()
            .find(|(name, _)| name.is_ascii())
            .or_else(|| face.families.first())
            .map(|(name, _)| name.trim().trim_start_matches('@'));
        if let Some(name) = name.filter(|name| !name.is_empty()) {
            families.insert(name.to_owned());
        }
    }

    families.into_iter().collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn enumerates_sorted_unique_families() {
        let families = installed_font_families();
        assert!(families.iter().all(|family| !family.trim().is_empty()));
        assert!(families.windows(2).all(|pair| pair[0] < pair[1]));
    }

    #[test]
    fn cached_families_round_trip() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("fonts.json");
        let families = vec!["Berkeley Mono".to_owned(), "Inter".to_owned()];
        store_cached(&path, &families);
        assert_eq!(load_cached(&path), Some(families));
    }

    #[test]
    fn empty_cache_is_a_miss() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("fonts.json");
        store_cached(&path, &[]);
        assert!(!path.exists());
        assert!(load_cached(&path).is_none());
    }
}
