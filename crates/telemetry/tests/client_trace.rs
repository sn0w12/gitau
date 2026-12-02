#![cfg(feature = "enabled")]

use std::sync::{Arc, Mutex, Once, OnceLock};

use telemetry::{AttrValue, Batch, ClientSpan, Config, EnvironmentContext, Sink};

#[derive(Debug, Default)]
struct Capture {
    batches: Mutex<Vec<Batch>>,
}

impl Sink for Capture {
    fn accept(&self, batch: &Batch) {
        self.batches.lock().unwrap().push(batch.clone());
    }
}

static CAPTURE: OnceLock<Arc<Capture>> = OnceLock::new();
static INIT: Once = Once::new();

fn setup() {
    INIT.call_once(|| {
        let capture = Arc::new(Capture::default());
        CAPTURE.set(Arc::clone(&capture)).unwrap();
        let config = Config::new(EnvironmentContext::detect("test"))
            .enabled(true)
            .env_kill_switch(false)
            .sample_permille(1000)
            .buffer_capacity(8)
            .max_attributes_per_span(2);
        telemetry::init(config, vec![capture]).unwrap();
    });
}

fn span(name: &str, started_us_ago: u64, duration_us: u64) -> ClientSpan {
    ClientSpan {
        name: name.to_owned(),
        started_us_ago,
        duration_us,
        attributes: Vec::new(),
    }
}

#[test]
fn records_a_webview_span_as_its_own_trace() {
    setup();

    let mut command = span("client.invoke.git_status", 9_000, 2_000);
    command.attributes = vec![
        ("command".to_owned(), AttrValue::Text("git.status".into())),
        ("path".to_owned(), AttrValue::Text(r"C:\secret\file".into())),
        ("ignored".to_owned(), AttrValue::Bool(true)),
    ];

    assert!(telemetry::record_client_spans(vec![
        command,
        span("ui.page.repo", 1_000, 500),
    ]));

    telemetry::flush();
    let batches = CAPTURE.get().unwrap().batches.lock().unwrap();
    let batch = batches.last().expect("a flushed batch");
    assert_eq!(batch.traces.len(), 2);

    let command = batch
        .traces
        .iter()
        .find(|trace| trace.root.name == "client.invoke.git_status")
        .expect("command trace");
    assert_eq!(command.duration_us, 2_000);
    assert_eq!(command.root.duration_us, 2_000);
    assert_eq!(command.root.start_us, 0);
    assert!(command.root.children.is_empty());
    assert_eq!(
        command.root.attributes.get("path"),
        Some(&AttrValue::Text("<path>".into()))
    );
    assert_eq!(command.root.attributes.len(), 2);

    let page = batch
        .traces
        .iter()
        .find(|trace| trace.root.name == "ui.page.repo")
        .expect("page trace");
    assert_eq!(page.duration_us, 500);

    assert!(!telemetry::record_client_spans(Vec::new()));

    telemetry::disable();
    assert!(!telemetry::record_client_spans(vec![span(
        "after_disable",
        0,
        1
    )]));
}
