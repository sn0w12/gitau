use crate::AttrValue;

/// A completed span measured by the webview.
///
/// Times are relative to the moment the batch is submitted, so the webview
/// clock and the process clock never have to agree.
pub struct ClientSpan {
    pub name: String,
    pub started_us_ago: u64,
    pub duration_us: u64,
    pub attributes: Vec<(String, AttrValue)>,
}
