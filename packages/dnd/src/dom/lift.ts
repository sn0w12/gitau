const LIFT_STYLES = [
    "position",
    "left",
    "top",
    "right",
    "bottom",
    "width",
    "height",
    "margin",
    "border",
    "padding",
    "background",
    "color",
    "overflow",
    "zIndex",
    "willChange",
    "transform",
] as const;

export interface LiftedElement {
    element: HTMLElement;
    rect(): DOMRect;
    move(dx: number, dy: number): void;
    restore(): void;
}

export interface LiftOptions {
    topLayer?: boolean;
}

/** Takes the real element out of flow and into the top layer so it can follow
 * the pointer without being clipped by scroll containers or masks. */
export function liftElement(
    element: HTMLElement,
    { topLayer = true }: LiftOptions = {}
): LiftedElement {
    const rect = element.getBoundingClientRect();
    const saved = new Map<string, string>();
    for (const name of LIFT_STYLES) {
        saved.set(name, element.style[name]);
    }
    const previousPopover = element.getAttribute("popover");

    for (const name of LIFT_STYLES) {
        element.style[name] = "";
    }
    element.style.position = "fixed";
    element.style.left = "0px";
    element.style.top = "0px";
    element.style.right = "auto";
    element.style.bottom = "auto";
    element.style.width = `${rect.width}px`;
    element.style.height = `${rect.height}px`;
    element.style.margin = "0";
    element.style.border = "none";
    element.style.padding = "0";
    element.style.background = "transparent";
    element.style.color = "inherit";
    element.style.overflow = "visible";
    element.style.zIndex = "60";
    element.style.willChange = "transform";
    element.style.transform = "translate(0px, 0px)";

    if (topLayer && typeof element.showPopover === "function") {
        element.setAttribute("popover", "manual");
        try {
            element.showPopover();
        } catch {
            element.removeAttribute("popover");
        }
    }

    const origin = element.getBoundingClientRect();
    element.style.left = `${rect.left - origin.left}px`;
    element.style.top = `${rect.top - origin.top}px`;

    return {
        element,
        rect: () => element.getBoundingClientRect(),
        move(dx: number, dy: number) {
            element.style.transform = `translate(${dx}px, ${dy}px)`;
        },
        restore() {
            if (element.matches(":popover-open")) {
                element.hidePopover();
            }
            if (previousPopover === null) {
                element.removeAttribute("popover");
            } else {
                element.setAttribute("popover", previousPopover);
            }
            for (const name of LIFT_STYLES) {
                const value = saved.get(name) ?? "";
                if (value === "") {
                    element.style[name] = "";
                } else {
                    element.style[name] = value;
                }
            }
        },
    };
}
