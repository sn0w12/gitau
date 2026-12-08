// @vitest-environment jsdom
import { render, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useWarmAfterPaint } from "@/hooks/use-warm-after-paint";

function Harness() {
    const warm = useWarmAfterPaint();
    return <span data-warm={warm} />;
}

describe("useWarmAfterPaint", () => {
    it("enables background work without waiting for a scroll", async () => {
        const view = render(<Harness />);
        expect(
            view.container.firstElementChild?.getAttribute("data-warm")
        ).toBe("false");
        await waitFor(() =>
            expect(
                view.container.firstElementChild?.getAttribute("data-warm")
            ).toBe("true")
        );
        view.unmount();
    });
});
