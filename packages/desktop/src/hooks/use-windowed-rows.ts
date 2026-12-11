import * as React from "react";

const FALLBACK_VIEWPORT_HEIGHT = 600;

/**
 * Fixed-height row window for a list that shares one scroll viewport with
 * other content. The range comes from the list container's offset inside
 * the viewport, so a section can sit anywhere in the scroll content and
 * still window from the viewport's scroll position. Zero-height viewports
 * (jsdom, hidden tabs) fall back to a deterministic height.
 */
export function useWindowedRows({
    count,
    rowHeight,
    containerRef,
    overscan = 6,
}: {
    count: number;
    rowHeight: number;
    containerRef: React.RefObject<HTMLElement | null>;
    overscan?: number;
}): { start: number; end: number } {
    const [geometry, setGeometry] = React.useState({
        top: 0,
        viewportHeight: FALLBACK_VIEWPORT_HEIGHT,
    });
    const geometryRef = React.useRef(geometry);
    const viewportHeightRef = React.useRef(FALLBACK_VIEWPORT_HEIGHT);

    const range = React.useMemo(
        () => computeRange(geometry, count, rowHeight, overscan),
        [geometry, count, rowHeight, overscan]
    );

    React.useLayoutEffect(() => {
        const container = containerRef.current;
        const viewport = container?.closest<HTMLElement>(
            '[data-slot="scroll-area-viewport"]'
        );
        if (!container || !viewport) return;

        const content = viewport.querySelector<HTMLElement>(
            '[data-slot="scroll-area-content"]'
        );
        // Distance from the content's top to the list's top; scrolling moves
        // both, so one measurement covers every scroll position.
        let offsetInContent: number | null = null;

        // Scroll only commits a new render when the visible window moves a
        // row, so a pixel scroll does not re-render the list every event.
        const commit = (next: { top: number; viewportHeight: number }) => {
            const nextRange = computeRange(next, count, rowHeight, overscan);
            const prevRange = computeRange(
                geometryRef.current,
                count,
                rowHeight,
                overscan
            );
            if (
                prevRange.start === nextRange.start &&
                prevRange.end === nextRange.end
            ) {
                return;
            }
            geometryRef.current = next;
            setGeometry(next);
        };

        const measureLayout = () => {
            const viewportHeight =
                viewport.clientHeight || FALLBACK_VIEWPORT_HEIGHT;
            viewportHeightRef.current = viewportHeight;
            offsetInContent = content
                ? container.getBoundingClientRect().top -
                  content.getBoundingClientRect().top
                : null;
            if (offsetInContent !== null) {
                commit({
                    top: offsetInContent - viewport.scrollTop,
                    viewportHeight,
                });
                return;
            }
            commit({
                top:
                    container.getBoundingClientRect().top -
                    viewport.getBoundingClientRect().top,
                viewportHeight,
            });
        };

        // scrollTop does not force layout; rect reads here would run on every
        // scroll event.
        const measureScroll = () => {
            if (offsetInContent === null) {
                measureLayout();
                return;
            }
            commit({
                top: offsetInContent - viewport.scrollTop,
                viewportHeight: viewportHeightRef.current,
            });
        };

        measureLayout();
        viewport.addEventListener("scroll", measureScroll, { passive: true });
        if (typeof ResizeObserver === "undefined") {
            return () => viewport.removeEventListener("scroll", measureScroll);
        }
        // Content height changes (filtering, collapsing a section) move this
        // list; watching it keeps the window aligned without scroll events.
        const observer = new ResizeObserver(measureLayout);
        observer.observe(viewport);
        if (content) observer.observe(content);
        return () => {
            viewport.removeEventListener("scroll", measureScroll);
            observer.disconnect();
        };
    }, [containerRef, count, rowHeight, overscan]);

    return {
        start: Math.min(range.start, Math.max(0, count - 1)),
        end: Math.min(count, range.end),
    };
}

function computeRange(
    geometry: { top: number; viewportHeight: number },
    count: number,
    rowHeight: number,
    overscan: number
): { start: number; end: number } {
    const firstVisible = Math.max(
        0,
        Math.min(count - 1, Math.floor(-geometry.top / rowHeight))
    );
    const visibleCount = Math.ceil(geometry.viewportHeight / rowHeight);
    return {
        start: Math.max(0, firstVisible - overscan),
        end: Math.min(count, firstVisible + visibleCount + overscan),
    };
}
