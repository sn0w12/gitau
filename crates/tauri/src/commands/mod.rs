use git::error::{GitError, SerializedError};

pub type CommandResult<T> = Result<T, SerializedError>;

pub use launch::spawn_detached;

pub fn to_serialized(err: GitError) -> SerializedError {
    telemetry::record_error(err.code(), &err);
    SerializedError::from(&err)
}

pub fn to_session_serialized(err: crate::session::SessionError) -> SerializedError {
    telemetry::record_error(err.code(), &err);
    SerializedError {
        code: err.code(),
        message: error_message(&err),
        retryable: false,
        detail: None,
    }
}

fn error_message(err: &crate::session::SessionError) -> String {
    err.to_string()
}

pub mod changes;
pub mod channel;
pub mod diff_image;
pub mod editor;
pub mod file_manager;
pub mod fonts;
pub mod forge;
pub mod frontend_telemetry;
pub mod highlight;
pub mod hooks;
pub mod icons;
pub mod launch;
pub mod lfs;
pub mod mutations;
pub mod queries;
pub mod remote_info;
pub mod remotes;
pub mod repository;
pub mod session;
pub mod settings;
pub mod startup;
pub mod submodules;
pub mod terminal;
pub mod workflows;
pub mod worktrees;
