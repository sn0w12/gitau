use std::hint::black_box;
use std::path::PathBuf;
use std::sync::OnceLock;

use criterion::{Criterion, criterion_group, criterion_main};
use git::api::history::{HistoryChartQuery, HistoryPageQuery};
use git::{Backend, BackendConfig};

fn fixture_repo() -> &'static PathBuf {
    static FIXTURE: OnceLock<PathBuf> = OnceLock::new();
    FIXTURE.get_or_init(|| {
        let outer = tempfile::tempdir().unwrap();
        let root = outer.path().join("bench-history");
        std::fs::create_dir_all(&root).unwrap();
        let repo = git2::Repository::init(&root).unwrap();
        let mut config = repo.config().unwrap();
        config.set_str("user.name", "Bench").unwrap();
        config.set_str("user.email", "bench@example.com").unwrap();
        drop(config);

        let mut index_holder = None;
        for i in 0..2000u32 {
            let content = format!("content for revision {i}\n");
            std::fs::write(root.join("file.txt"), &content).unwrap();
            let mut index = repo.index().unwrap();
            index.add_path(std::path::Path::new("file.txt")).unwrap();
            index.write().unwrap();
            let tree_id = index.write_tree().unwrap();
            let tree = repo.find_tree(tree_id).unwrap();
            let sig = git2::Signature::now("Bench", "bench@example.com").unwrap();
            let parents: Vec<git2::Commit> = match repo.head() {
                Ok(head) => vec![head.peel_to_commit().unwrap()],
                Err(_) => vec![],
            };
            let refs: Vec<&git2::Commit> = parents.iter().collect();
            let oid = repo
                .commit(
                    Some("HEAD"),
                    &sig,
                    &sig,
                    &format!("commit {i}"),
                    &tree,
                    refs.as_slice(),
                )
                .unwrap();
            index_holder = Some(oid);
        }
        black_box(index_holder);
        std::mem::forget(outer);
        root
    })
}

fn runtime() -> &'static tokio::runtime::Runtime {
    static RT: OnceLock<tokio::runtime::Runtime> = OnceLock::new();
    RT.get_or_init(|| tokio::runtime::Runtime::new().unwrap())
}

fn bench_history(c: &mut Criterion) {
    let root = fixture_repo().clone();
    let backend = Backend::new(BackendConfig {
        watch_worktree: false,
        ..Default::default()
    });
    let opened = runtime().block_on(backend.open_repository(&root)).unwrap();

    // Prime the cache so `page-100-of-2000` measures steady-state hits from
    // the first sample, not the initial miss.
    runtime()
        .block_on(backend.history_page(
            opened.id,
            HistoryPageQuery {
                limit: 100,
                ..Default::default()
            },
            Default::default(),
        ))
        .unwrap();

    c.bench_function("history/page-100-of-2000", |b| {
        b.iter(|| {
            let page = runtime().block_on(backend.history_page(
                opened.id,
                black_box(HistoryPageQuery {
                    limit: 100,
                    ..Default::default()
                }),
                Default::default(),
            ));
            assert_eq!(page.unwrap().commits.len(), 100);
        })
    });

    // Search scans the whole cached walk before paginating; every commit
    // matches "commit" so this isolates the filter itself. Cleared per
    // iteration because pages are generation-keyed cached values.
    c.bench_function("history/search-full-walk", |b| {
        b.iter(|| {
            backend.clear_repository_caches(opened.id).unwrap();
            let page = runtime().block_on(backend.history_page(
                opened.id,
                black_box(HistoryPageQuery {
                    limit: 100,
                    search: Some("commit 1".to_owned()),
                    ..Default::default()
                }),
                Default::default(),
            ));
            assert_eq!(page.unwrap().commits.len(), 100);
        })
    });

    c.bench_function("history/page-100-cold", |b| {
        b.iter(|| {
            backend.clear_repository_caches(opened.id).unwrap();
            let page = runtime().block_on(backend.history_page(
                opened.id,
                black_box(HistoryPageQuery {
                    limit: 100,
                    skip: 150,
                    ..Default::default()
                }),
                Default::default(),
            ));
            black_box(page.unwrap().commits.len());
        })
    });

    // Clears immutable history caches too: the honest worst case for a page
    // the process has never served.
    c.bench_function("history/page-100-trulycold", |b| {
        b.iter(|| {
            backend.clear_repository_history_caches(opened.id).unwrap();
            backend.clear_repository_caches(opened.id).unwrap();
            let page = runtime().block_on(backend.history_page(
                opened.id,
                black_box(HistoryPageQuery {
                    limit: 100,
                    skip: 150,
                    ..Default::default()
                }),
                Default::default(),
            ));
            black_box(page.unwrap().commits.len());
        })
    });

    // Aggregates the full 2000-commit walk with per-commit diff stats. Every
    // commit is new to the stats cache per iteration, so this is the full
    // revwalk plus 2000 tree diffs.
    c.bench_function("history/chart-cold", |b| {
        b.iter(|| {
            backend.clear_repository_history_caches(opened.id).unwrap();
            backend.clear_repository_caches(opened.id).unwrap();
            let chart = runtime().block_on(backend.history_chart(
                opened.id,
                black_box(HistoryChartQuery::default()),
                Default::default(),
            ));
            assert_eq!(chart.unwrap().total_commits, 2000);
        })
    });

    // Same work after the caches have settled: walk and stat points are all
    // hits, so this isolates aggregation.
    c.bench_function("history/chart-warm", |b| {
        b.iter(|| {
            let chart = runtime().block_on(backend.history_chart(
                opened.id,
                black_box(HistoryChartQuery::default()),
                Default::default(),
            ));
            assert_eq!(chart.unwrap().total_commits, 2000);
        })
    });

    // The chart after a page of history has been served: the walk and the
    // first 100 summaries are already cached, so only the remaining commits
    // pay for diff stats.
    c.bench_function("history/chart-after-page", |b| {
        b.iter(|| {
            backend.clear_repository_history_caches(opened.id).unwrap();
            backend.clear_repository_caches(opened.id).unwrap();
            runtime()
                .block_on(backend.history_page(
                    opened.id,
                    black_box(HistoryPageQuery {
                        limit: 100,
                        ..Default::default()
                    }),
                    Default::default(),
                ))
                .unwrap();
            let chart = runtime().block_on(backend.history_chart(
                opened.id,
                black_box(HistoryChartQuery::default()),
                Default::default(),
            ));
            assert_eq!(chart.unwrap().total_commits, 2000);
        })
    });
}

/// History chart cost against a real repository.
///
/// The synthetic fixture above commits a single one-line file per revision,
/// which makes its per-commit cost roughly an order of magnitude below a real
/// repository. Point `GITAU_BENCH_REPO` at an actual checkout to measure the
/// cases that matter:
///
///   * `cold`  no in-memory or on-disk cache: the true first-run cost.
///   * `disk`  on-disk cache present, in-memory cleared: what every app launch
///     after the first one pays.
///   * `warm`  everything cached: the floor.
fn bench_real_chart(c: &mut Criterion) {
    let Ok(raw) = std::env::var("GITAU_BENCH_REPO") else {
        return;
    };
    let root = std::path::PathBuf::from(&raw);
    if !root.exists() {
        panic!("GITAU_BENCH_REPO does not exist: {}", root.display());
    }

    let cache_dir = tempfile::tempdir().unwrap();
    let base = cache_dir.path().join("history-stats");

    let backend = Backend::new(BackendConfig {
        watch_worktree: false,
        ..Default::default()
    });
    backend.initialize_history_stats_cache(base.clone());
    let opened = runtime()
        .block_on(backend.open_repository(&root))
        .expect("open repository");

    let query = HistoryChartQuery::default();

    // Populate the on-disk cache and report the fixture size once.
    let cold = runtime()
        .block_on(backend.history_chart(opened.id, query.clone(), Default::default()))
        .expect("cold chart");
    let commits = cold.total_commits;
    let mut store_bytes = 0u64;
    if let Ok(entries) = std::fs::read_dir(&base) {
        for entry in entries.flatten() {
            store_bytes += entry.metadata().map(|m| m.len()).unwrap_or(0);
        }
    }
    println!(
        "\n  repo: {}\n  commits charted: {}\n  chart buckets: {}\n  cache on disk: {} bytes ({:.1} bytes/commit)\n",
        root.display(),
        commits,
        cold.buckets.len(),
        store_bytes,
        store_bytes as f64 / f64::from(commits.max(1)),
    );
    assert!(commits > 0, "repository has no chartable commits");

    c.bench_function("real/chart-cold", |b| {
        b.iter(|| {
            backend.clear_repository_history_caches(opened.id).unwrap();
            backend.clear_repository_caches(opened.id).unwrap();
            std::fs::remove_dir_all(&base).ok();
            let chart = runtime().block_on(backend.history_chart(
                opened.id,
                black_box(query.clone()),
                Default::default(),
            ));
            black_box(chart.unwrap().total_commits);
        })
    });

    c.bench_function("real/chart-disk-cached", |b| {
        b.iter(|| {
            // In-memory caches cleared, on-disk kept: a fresh process on a
            // repository it has seen before.
            backend.clear_repository_history_caches(opened.id).unwrap();
            backend.clear_repository_caches(opened.id).unwrap();
            let chart = runtime().block_on(backend.history_chart(
                opened.id,
                black_box(query.clone()),
                Default::default(),
            ));
            black_box(chart.unwrap().total_commits);
        })
    });

    c.bench_function("real/chart-warm", |b| {
        b.iter(|| {
            let chart = runtime().block_on(backend.history_chart(
                opened.id,
                black_box(query.clone()),
                Default::default(),
            ));
            black_box(chart.unwrap().total_commits);
        })
    });
}

/// History page cost against a real repository, next to `bench_real_chart`.
///
/// The synthetic fixture commits a one-line file per revision, which is far
/// below a real repository's per-commit diff size. Point `GITAU_BENCH_REPO` at
/// an actual checkout to measure:
///
///   * `warm`  page in the LRU: the floor.
///   * `cold`  page and immutable caches cleared with the chart's per-commit
///     points already on disk, which is what a relaunch sees after the
///     repo-open chart prefetch has run once.
///   * `barren` the points file removed too: the true first-run cost.
fn remove_walk_files(dir: &std::path::Path) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        if entry.file_name().to_string_lossy().starts_with("walk-") {
            let _ = std::fs::remove_file(entry.path());
        }
    }
}

fn bench_real_history_page(c: &mut Criterion) {
    let Ok(raw) = std::env::var("GITAU_BENCH_REPO") else {
        return;
    };
    let root = std::path::PathBuf::from(&raw);
    if !root.exists() {
        panic!("GITAU_BENCH_REPO does not exist: {}", root.display());
    }

    let query = HistoryPageQuery {
        limit: 100,
        ..Default::default()
    };

    // Primed: the chart prefetch has written per-commit points, which is what
    // a relaunch sees before it opens History.
    let primed_dir = tempfile::tempdir().unwrap();
    let primed = Backend::new(BackendConfig {
        watch_worktree: false,
        ..Default::default()
    });
    primed.initialize_history_stats_cache(primed_dir.path().join("history-stats"));
    let primed_repo = runtime()
        .block_on(primed.open_repository(&root))
        .expect("open repository");
    runtime()
        .block_on(primed.history_chart(
            primed_repo.id,
            HistoryChartQuery::default(),
            Default::default(),
        ))
        .expect("prime chart");
    runtime()
        .block_on(primed.history_page(primed_repo.id, query.clone(), Default::default()))
        .expect("prime history page");

    c.bench_function("real/history-page-warm", |b| {
        b.iter(|| {
            let page = runtime().block_on(primed.history_page(
                primed_repo.id,
                black_box(query.clone()),
                Default::default(),
            ));
            black_box(page.unwrap().commits.len());
        })
    });

    c.bench_function("real/history-page-cold", |b| {
        b.iter(|| {
            primed.clear_repository_caches(primed_repo.id).unwrap();
            primed
                .clear_repository_history_caches(primed_repo.id)
                .unwrap();
            let page = runtime().block_on(primed.history_page(
                primed_repo.id,
                black_box(query.clone()),
                Default::default(),
            ));
            black_box(page.unwrap().commits.len());
        })
    });

    // Barren: no points on disk, the true first-run cost.
    let barren_dir = tempfile::tempdir().unwrap();
    let barren = Backend::new(BackendConfig {
        watch_worktree: false,
        ..Default::default()
    });
    barren.initialize_history_stats_cache(barren_dir.path().join("history-stats"));
    let barren_repo = runtime()
        .block_on(barren.open_repository(&root))
        .expect("open repository");

    let walk_dir = barren_dir.path().join("history-stats");
    c.bench_function("real/history-page-barren", |b| {
        b.iter(|| {
            barren.clear_repository_caches(barren_repo.id).unwrap();
            barren
                .clear_repository_history_caches(barren_repo.id)
                .unwrap();
            remove_walk_files(&walk_dir);
            let page = runtime().block_on(barren.history_page(
                barren_repo.id,
                black_box(query.clone()),
                Default::default(),
            ));
            black_box(page.unwrap().commits.len());
        })
    });
}

criterion_group!(
    benches,
    bench_history,
    bench_real_chart,
    bench_real_history_page
);
criterion_main!(benches);
