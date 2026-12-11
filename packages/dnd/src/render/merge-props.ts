export type PropsRecord = Record<string, unknown>;

function isEventHandler(
    key: string,
    value: unknown
): value is (...args: unknown[]) => void {
    return (
        key.length > 2 &&
        key.charCodeAt(0) === 111 &&
        key.charCodeAt(1) === 110 &&
        key.charCodeAt(2) >= 65 &&
        key.charCodeAt(2) <= 90 &&
        typeof value === "function"
    );
}

function joinClassNames(a: unknown, b: unknown): string | undefined {
    const left = typeof a === "string" ? a : "";
    const right = typeof b === "string" ? b : "";
    const joined = [right, left].filter(Boolean).join(" ");
    return joined.length > 0 ? joined : undefined;
}

/** Merges prop objects with Base UI semantics: later values win, except
 * `className` (concatenated), `style` (shallow merged), and event handlers
 * (chained, rightmost first). `ref` is not merged. */
export function mergeProps(
    ...sets: Array<PropsRecord | undefined | null>
): PropsRecord {
    const result: PropsRecord = {};
    for (const set of sets) {
        if (!set) continue;
        for (const key in set) {
            const value = set[key];
            if (value === undefined) continue;
            if (key === "className") {
                result[key] = joinClassNames(result[key], value);
            } else if (key === "style") {
                result[key] = {
                    ...(typeof result[key] === "object" && result[key] !== null
                        ? (result[key] as object)
                        : {}),
                    ...(typeof value === "object" && value !== null
                        ? (value as object)
                        : {}),
                };
            } else if (
                isEventHandler(key, value) &&
                isEventHandler(key, result[key])
            ) {
                const rightmost = value;
                const previous = result[key] as (...args: unknown[]) => void;
                result[key] = (...args: unknown[]) => {
                    rightmost(...args);
                    previous(...args);
                };
            } else {
                result[key] = value;
            }
        }
    }
    return result;
}
