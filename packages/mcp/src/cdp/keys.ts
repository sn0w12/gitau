export interface KeySpec {
    key: string;
    code: string;
    vk: number;
    modifiers: number;
}

const KEY_SPECS: Record<string, Omit<KeySpec, "modifiers">> = {
    enter: { key: "Enter", code: "Enter", vk: 13 },
    escape: { key: "Escape", code: "Escape", vk: 27 },
    esc: { key: "Escape", code: "Escape", vk: 27 },
    tab: { key: "Tab", code: "Tab", vk: 9 },
    backspace: { key: "Backspace", code: "Backspace", vk: 8 },
    delete: { key: "Delete", code: "Delete", vk: 46 },
    arrowdown: { key: "ArrowDown", code: "ArrowDown", vk: 40 },
    arrowup: { key: "ArrowUp", code: "ArrowUp", vk: 38 },
    arrowleft: { key: "ArrowLeft", code: "ArrowLeft", vk: 37 },
    arrowright: { key: "ArrowRight", code: "ArrowRight", vk: 39 },
    home: { key: "Home", code: "Home", vk: 36 },
    end: { key: "End", code: "End", vk: 35 },
    pageup: { key: "PageUp", code: "PageUp", vk: 33 },
    pagedown: { key: "PageDown", code: "PageDown", vk: 34 },
    space: { key: " ", code: "Space", vk: 32 },
};

for (let index = 1; index <= 12; index += 1) {
    KEY_SPECS[`f${index}`] = {
        key: `F${index}`,
        code: `F${index}`,
        vk: 111 + index,
    };
}

const MODIFIER_BITS: Record<string, number> = {
    alt: 1,
    ctrl: 2,
    control: 2,
    meta: 4,
    mod: process.platform === "darwin" ? 4 : 2,
    shift: 8,
};

export function parseKey(input: string): KeySpec {
    const parts = input.split("+").filter(Boolean);
    const rawKey = parts.pop() ?? "";
    let modifiers = 0;
    for (const part of parts) {
        modifiers |= MODIFIER_BITS[part.toLowerCase()] ?? 0;
    }

    const spec = KEY_SPECS[rawKey.toLowerCase()];
    if (spec) return { ...spec, modifiers };

    if (rawKey.length === 1) {
        if (/[a-z]/i.test(rawKey)) {
            const upper = rawKey.toUpperCase();
            return {
                key: rawKey,
                code: `Key${upper}`,
                vk: upper.charCodeAt(0),
                modifiers,
            };
        }
        if (/[0-9]/.test(rawKey)) {
            return {
                key: rawKey,
                code: `Digit${rawKey}`,
                vk: rawKey.charCodeAt(0),
                modifiers,
            };
        }
        return {
            key: rawKey,
            code: "",
            vk: rawKey.toUpperCase().charCodeAt(0),
            modifiers,
        };
    }

    throw new Error(`Unsupported key: ${input}`);
}
