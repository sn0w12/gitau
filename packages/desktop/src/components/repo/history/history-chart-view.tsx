import { useEffect, useMemo, useState, type ComponentType } from "react";

import { loadHistoryChart } from "@/components/repo/history/history-chart-loader";
import {
    HISTORY_CHART_HEIGHT,
    type HistoryChartRow,
} from "@/components/repo/history/history-chart-types";
import { useHistoryChart } from "@/hooks/repositories/use-repository-queries";
import type { ChartBucketSize } from "@/lib/backend/protocol";

type HistoryChartComponent = ComponentType<{
    rows: readonly HistoryChartRow[];
}>;

/** UTC-only formatters: bucket starts are epoch-aligned to UTC boundaries. */
function createTickFormatter(bucketSize: ChartBucketSize) {
    const date = new Intl.DateTimeFormat("en-US", {
        timeZone: "UTC",
        month: "short",
        day: "numeric",
    });
    const dateTime = new Intl.DateTimeFormat("en-US", {
        timeZone: "UTC",
        month: "short",
        day: "numeric",
        hour: "numeric",
    });
    const monthYear = new Intl.DateTimeFormat("en-US", {
        timeZone: "UTC",
        month: "short",
        year: "numeric",
    });

    return (startSeconds: number) => {
        const start = new Date(startSeconds * 1000);
        switch (bucketSize) {
            // Sub-day tiers need the time of day to stay unambiguous.
            case "hour":
            case "quarterDay":
            case "halfDay":
                return dateTime.format(start);
            case "month":
                return monthYear.format(start);
            case "quarter": {
                const month = start.getUTCMonth();
                return `Q${Math.floor(month / 3) + 1} ${start.getUTCFullYear()}`;
            }
            default:
                return date.format(start);
        }
    };
}

export function EmptyHistoryChart() {
    return (
        <div className="h-[calc(var(--spacing)*18.5-1px)] w-full border-b border-transparent" />
    );
}

export function HistoryChartView({ repoId }: { repoId: number }) {
    const chart = useHistoryChart(repoId);
    const data = chart.data;
    const [Chart, setChart] = useState<HistoryChartComponent | null>(null);

    useEffect(() => {
        let live = true;
        void loadHistoryChart().then((module) => {
            if (live) setChart(() => module.HistoryChart);
        });
        return () => {
            live = false;
        };
    }, []);

    const rows = useMemo<HistoryChartRow[]>(() => {
        if (!data || data.buckets.length === 0) return [];
        const tick = createTickFormatter(data.bucketSize);
        return data.buckets.map((bucket) => ({
            label: tick(bucket.startSeconds),
            additions: bucket.additions,
            deletions: bucket.deletions,
            commits: bucket.commits,
        }));
    }, [data]);

    if (chart.isError) {
        return (
            <div
                style={{ height: HISTORY_CHART_HEIGHT }}
                className="flex items-center justify-center p-4 text-sm text-muted-foreground"
            >
                {chart.error.message}
            </div>
        );
    } else if (!chart.isPending && rows.length === 0) {
        return <EmptyHistoryChart />;
    }

    return (
        <div
            style={{ height: HISTORY_CHART_HEIGHT }}
            className="relative w-full border-b"
        >
            {Chart !== null && rows.length > 0 ? (
                <Chart rows={rows} />
            ) : (
                <EmptyHistoryChart />
            )}
        </div>
    );
}
