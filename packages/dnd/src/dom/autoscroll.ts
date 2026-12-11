export interface AutoScrollOptions {
    edge: number;
    speed: number;
}

interface Point {
    x: number;
    y: number;
}

function edgeStep(
    position: number,
    start: number,
    end: number,
    edge: number,
    speed: number
): number {
    if (position < start || position > end) return 0;
    const distanceStart = position - start;
    const distanceEnd = end - position;
    if (distanceStart < edge) {
        return -Math.ceil(((edge - distanceStart) / edge) * speed);
    }
    if (distanceEnd < edge) {
        return Math.ceil(((edge - distanceEnd) / edge) * speed);
    }
    return 0;
}

function isScrollable(element: HTMLElement): boolean {
    const style = getComputedStyle(element);
    const scrollX = style.overflowX === "auto" || style.overflowX === "scroll";
    const scrollY = style.overflowY === "auto" || style.overflowY === "scroll";
    return (
        (scrollX && element.scrollWidth > element.clientWidth) ||
        (scrollY && element.scrollHeight > element.clientHeight)
    );
}

/** Scrolls the nearest scrollable ancestors while the pointer is near an edge. */
export function startAutoScroll(
    getElement: () => HTMLElement | null,
    getPoint: () => Point | null,
    { edge, speed }: AutoScrollOptions
): () => void {
    let frame = 0;
    let active = true;

    const tick = () => {
        if (!active) return;
        const point = getPoint();
        const fallback = getElement();
        if (point && typeof document.elementsFromPoint === "function") {
            const stack = document.elementsFromPoint(point.x, point.y);
            const start =
                stack.find(
                    (node): node is HTMLElement =>
                        node instanceof HTMLElement && isScrollable(node)
                ) ?? fallback;
            let node: HTMLElement | null = start;
            while (node) {
                if (isScrollable(node)) {
                    const rect = node.getBoundingClientRect();
                    const dx = edgeStep(
                        point.x,
                        rect.left,
                        rect.right,
                        edge,
                        speed
                    );
                    const dy = edgeStep(
                        point.y,
                        rect.top,
                        rect.bottom,
                        edge,
                        speed
                    );
                    if (dx !== 0) node.scrollLeft += dx;
                    if (dy !== 0) node.scrollTop += dy;
                }
                node = node.parentElement;
            }
        }
        frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => {
        active = false;
        cancelAnimationFrame(frame);
    };
}
