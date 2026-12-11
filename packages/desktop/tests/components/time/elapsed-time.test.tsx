// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ElapsedTime } from "@/components/time/elapsed-time";

describe("ElapsedTime", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-05-01T12:00:00Z"));
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it("counts up while mounted", () => {
        const { container } = render(<ElapsedTime since={Date.now()} />);
        expect(container.textContent).toBe("0s");

        act(() => vi.advanceTimersByTime(1_500));
        expect(container.textContent).toBe("1s");

        act(() => vi.advanceTimersByTime(60_000));
        expect(container.textContent).toBe("1m 1s");
    });

    it("shares one clock and stops it with the last counter", () => {
        const first = render(<ElapsedTime since={Date.now()} />);
        const second = render(<ElapsedTime since={Date.now()} />);
        expect(vi.getTimerCount()).toBe(1);

        first.unmount();
        expect(vi.getTimerCount()).toBe(1);

        second.unmount();
        expect(vi.getTimerCount()).toBe(0);
    });
});
