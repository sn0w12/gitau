use std::path::PathBuf;

/// `--data-dir <path>` redirects settings, session, caches, and logs into an
/// isolated root. Used by the MCP harness so an agent never touches the
/// user's real app data.
pub fn data_dir() -> Option<PathBuf> {
    data_dir_from(std::env::args_os().skip(1))
}

fn data_dir_from(args: impl IntoIterator<Item = std::ffi::OsString>) -> Option<PathBuf> {
    let mut pargs = pico_args::Arguments::from_vec(args.into_iter().collect());
    let path: Option<PathBuf> = pargs.opt_value_from_str("--data-dir").ok()?;
    path.map(absolute)
}

fn absolute(path: PathBuf) -> PathBuf {
    if path.is_absolute() {
        return path;
    }
    std::env::current_dir()
        .map(|cwd| cwd.join(&path))
        .unwrap_or(path)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn args(values: &[&str]) -> Vec<std::ffi::OsString> {
        values.iter().map(std::ffi::OsString::from).collect()
    }

    #[test]
    fn parses_absolute_data_dir() {
        let root = std::env::current_dir().unwrap().join("fixtures/gitau");
        let parsed = data_dir_from(args(&["--data-dir", root.to_str().unwrap()]));
        assert_eq!(parsed, Some(root));
    }

    #[cfg(windows)]
    #[test]
    fn keeps_windows_drive_paths_intact() {
        let parsed = data_dir_from(args(&["--data-dir", "C:/fixtures/gitau"]));
        assert_eq!(parsed, Some(PathBuf::from("C:/fixtures/gitau")));
    }

    #[test]
    fn ignores_missing_and_unknown_args() {
        assert_eq!(data_dir_from(args(&["--session", "s.json"])), None);
        assert_eq!(data_dir_from(Vec::<std::ffi::OsString>::new()), None);
    }

    #[test]
    fn resolves_relative_data_dir_against_cwd() {
        let parsed = data_dir_from(args(&["--data-dir", "fixtures"])).unwrap();
        assert!(parsed.is_absolute());
        assert!(parsed.ends_with("fixtures"));
    }
}
