use serde::Deserialize;

use crate::commands::CommandResult;

const MAX_SPANS: usize = 256;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FrontendSpan {
    pub name: String,
    pub started_us_ago: u64,
    pub duration_us: u64,
    #[serde(default)]
    pub attributes: Vec<FrontendAttribute>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FrontendAttribute {
    pub key: String,
    pub value: FrontendValue,
}

#[derive(Deserialize)]
#[serde(untagged)]
pub enum FrontendValue {
    Bool(bool),
    Number(f64),
    Text(String),
}

/// Adds completed webview spans to the process-wide telemetry buffer.
#[tauri::command]
pub fn telemetry_record_frontend(spans: Vec<FrontendSpan>) -> CommandResult<()> {
    if !telemetry::is_enabled() {
        return Ok(());
    }

    telemetry::record_client_spans(
        spans
            .into_iter()
            .take(MAX_SPANS)
            .map(|span| telemetry::ClientSpan {
                name: span.name,
                started_us_ago: span.started_us_ago,
                duration_us: span.duration_us,
                attributes: span
                    .attributes
                    .into_iter()
                    .map(|attribute| (attribute.key, attribute_value(attribute.value)))
                    .collect(),
            })
            .collect(),
    );
    Ok(())
}

fn attribute_value(value: FrontendValue) -> telemetry::AttrValue {
    match value {
        FrontendValue::Bool(value) => telemetry::AttrValue::Bool(value),
        FrontendValue::Number(value)
            if value.is_finite()
                && value.fract() == 0.0
                && value >= i64::MIN as f64
                && value <= i64::MAX as f64 =>
        {
            telemetry::AttrValue::Int(value as i64)
        }
        FrontendValue::Number(value) => telemetry::AttrValue::from(value),
        FrontendValue::Text(value) => telemetry::AttrValue::Text(value),
    }
}
