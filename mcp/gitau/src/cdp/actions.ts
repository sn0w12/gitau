import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { sleep } from "../process/run.ts";
import type { Cdp } from "./client.ts";
import { parseKey } from "./keys.ts";
import { takeSnapshot } from "./snapshot.ts";
import type {
    SnapshotOptions,
    SnapshotRef,
    SnapshotResult,
} from "./snapshot.ts";

export interface TargetArgs {
    ref?: string;
    selector?: string;
    text?: string;
}

export interface ClickArgs extends TargetArgs {
    button?: "left" | "right" | "middle";
    clickCount?: number;
}

export interface ScreenshotArgs {
    ref?: string;
    selector?: string;
    path?: string;
    fullPage?: boolean;
}

export interface WaitForArgs {
    text?: string;
    selector?: string;
    state?: "visible" | "hidden" | "attached" | "detached";
    ms?: number;
    timeout?: number;
}

interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
    tag: string;
    text: string;
}

interface ResolvedTarget {
    objectId: string;
    description: string;
}

export class UiDriver {
    private readonly cdp: Cdp;
    private readonly repoRoot: string;
    private refs = new Map<string, SnapshotRef>();

    constructor(cdp: Cdp, repoRoot: string) {
        this.cdp = cdp;
        this.repoRoot = repoRoot;
        cdp.on("Page.frameNavigated", () => this.refs.clear());
    }

    async snapshot(options: SnapshotOptions = {}): Promise<SnapshotResult> {
        const result = await takeSnapshot(this.cdp, options);
        this.refs = new Map(result.refs.map((ref) => [ref.ref, ref]));
        return result;
    }

    get refCount(): number {
        return this.refs.size;
    }

    clearRefs(): void {
        this.refs.clear();
    }

    private async resolveTarget(args: TargetArgs): Promise<ResolvedTarget> {
        if (args.ref) {
            const info = this.refs.get(args.ref);
            if (!info) {
                throw new Error(
                    `Unknown ref ${args.ref}; take a new snapshot first.`
                );
            }
            const resolved = await this.cdp.send<{
                object?: { objectId?: string };
            }>("DOM.resolveNode", {
                backendNodeId: info.backendNodeId,
            });
            if (!resolved.object?.objectId) {
                throw new Error(
                    `Ref ${args.ref} is no longer in the page; take a new snapshot.`
                );
            }
            return {
                objectId: resolved.object.objectId,
                description: `${info.role} ${JSON.stringify(info.name)}`,
            };
        }

        if (args.selector) {
            const result = await this.cdp.send<{
                result: { objectId?: string };
                exceptionDetails?: unknown;
            }>("Runtime.evaluate", {
                expression: `document.querySelector(${JSON.stringify(args.selector)})`,
                returnByValue: false,
            });
            if (result.exceptionDetails) {
                throw new Error("Selector evaluation failed");
            }
            if (!result.result.objectId) {
                throw new Error(`No element matches selector ${args.selector}`);
            }
            return {
                objectId: result.result.objectId,
                description: args.selector,
            };
        }

        if (args.text) {
            const result = await this.cdp.send<{
                result: { objectId?: string };
            }>("Runtime.evaluate", {
                expression: `(() => {
                    const wanted = ${JSON.stringify(args.text)};
                    const all = [...document.querySelectorAll("*")];
                    const exact = all.find(
                        (element) =>
                            element.children.length === 0 &&
                            element.textContent?.trim() === wanted
                    );
                    return (
                        exact ??
                        all.find(
                            (element) => element.textContent?.trim() === wanted
                        ) ??
                        all.find((element) =>
                            element.textContent?.trim().includes(wanted)
                        ) ??
                        null
                    );
                })()`,
                returnByValue: false,
            });
            if (!result.result.objectId) {
                throw new Error(
                    `No element contains text ${JSON.stringify(args.text)}`
                );
            }
            return {
                objectId: result.result.objectId,
                description: `text ${JSON.stringify(args.text)}`,
            };
        }

        throw new Error("Provide ref, selector, or text");
    }

    private async callOnObject<T>(
        objectId: string,
        functionDeclaration: string,
        args: unknown[] = []
    ): Promise<T> {
        const result = await this.cdp.send<{
            result: { value?: unknown };
            exceptionDetails?: { exception?: { description?: string } };
        }>("Runtime.callFunctionOn", {
            objectId,
            functionDeclaration,
            arguments: args.map((value) => ({ value })),
            returnByValue: true,
            awaitPromise: true,
        });
        if (result.exceptionDetails) {
            throw new Error(
                result.exceptionDetails.exception?.description ??
                    "Element call failed"
            );
        }
        return result.result.value as T;
    }

    private async getRect(objectId: string): Promise<Rect> {
        await this.callOnObject(
            objectId,
            `function () { this.scrollIntoView({ block: "center", inline: "center" }); }`
        );
        await sleep(50);
        return this.callOnObject<Rect>(
            objectId,
            `function () {
                const rect = this.getBoundingClientRect();
                return {
                    x: rect.x,
                    y: rect.y,
                    width: rect.width,
                    height: rect.height,
                    tag: this.tagName,
                    text: String(this.innerText ?? this.value ?? "").slice(0, 120),
                };
            }`
        );
    }

    async click(args: ClickArgs): Promise<Record<string, unknown>> {
        const target = await this.resolveTarget(args);
        const rect = await this.getRect(target.objectId);
        if (rect.width <= 0 || rect.height <= 0) {
            await this.callOnObject(
                target.objectId,
                `function () { this.click(); }`
            );
            return { clicked: target.description, fallback: true };
        }

        const x = rect.x + rect.width / 2;
        const y = rect.y + rect.height / 2;
        const button = args.button ?? "left";
        const clickCount = args.clickCount ?? 1;
        await this.cdp.send("Input.dispatchMouseEvent", {
            type: "mouseMoved",
            x,
            y,
            button: "none",
        });
        for (let index = 1; index <= clickCount; index += 1) {
            await this.cdp.send("Input.dispatchMouseEvent", {
                type: "mousePressed",
                x,
                y,
                button,
                clickCount: index,
            });
            await this.cdp.send("Input.dispatchMouseEvent", {
                type: "mouseReleased",
                x,
                y,
                button,
                clickCount: index,
            });
        }
        await sleep(120);
        return {
            clicked: target.description,
            x: Math.round(x),
            y: Math.round(y),
            text: rect.text,
        };
    }

    async hover(args: TargetArgs): Promise<Record<string, unknown>> {
        const target = await this.resolveTarget(args);
        const rect = await this.getRect(target.objectId);
        const x = rect.x + rect.width / 2;
        const y = rect.y + rect.height / 2;
        await this.cdp.send("Input.dispatchMouseEvent", {
            type: "mouseMoved",
            x,
            y,
            button: "none",
        });
        await sleep(150);
        return { hovered: target.description, x, y, text: rect.text };
    }

    async fill(
        args: TargetArgs & { value: string }
    ): Promise<Record<string, unknown>> {
        const target = await this.resolveTarget(args);
        const value = await this.callOnObject<string | undefined>(
            target.objectId,
            `function (value) {
                this.focus();
                if (this.isContentEditable) {
                    this.textContent = value;
                    this.dispatchEvent(
                        new InputEvent("input", {
                            bubbles: true,
                            data: value,
                            inputType: "insertText",
                        })
                    );
                    return this.textContent;
                }
                const proto =
                    this instanceof HTMLTextAreaElement
                        ? HTMLTextAreaElement.prototype
                        : HTMLInputElement.prototype;
                const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
                if (setter) setter.call(this, value);
                else this.value = value;
                this.dispatchEvent(new Event("input", { bubbles: true }));
                this.dispatchEvent(new Event("change", { bubbles: true }));
                return this.value;
            }`,
            [args.value]
        );
        return { filled: target.description, value };
    }

    async type(
        args: TargetArgs & {
            text: string;
            delay?: number;
            submit?: boolean;
        }
    ): Promise<Record<string, unknown>> {
        const target = await this.resolveTarget(args);
        await this.callOnObject(
            target.objectId,
            `function () { this.focus(); }`
        );
        const delay = args.delay ?? 0;
        if (delay > 0) {
            for (const character of args.text) {
                await this.cdp.send("Input.insertText", {
                    text: character,
                });
                await sleep(delay);
            }
        } else {
            await this.cdp.send("Input.insertText", { text: args.text });
        }
        if (args.submit) await this.press({ key: "Enter" });
        return { typed: args.text.length, target: target.description };
    }

    async press(args: {
        key: string;
        ref?: string;
        selector?: string;
        count?: number;
    }): Promise<Record<string, unknown>> {
        if (args.ref || args.selector) {
            const target = await this.resolveTarget(args);
            await this.callOnObject(
                target.objectId,
                `function () { this.focus(); }`
            );
        }

        const spec = parseKey(args.key);
        const printable =
            !spec.modifiers && spec.key.length === 1 ? spec.key : undefined;
        for (let index = 0; index < (args.count ?? 1); index += 1) {
            await this.cdp.send("Input.dispatchKeyEvent", {
                type: "keyDown",
                key: spec.key,
                code: spec.code,
                windowsVirtualKeyCode: spec.vk,
                nativeVirtualKeyCode: spec.vk,
                modifiers: spec.modifiers,
                ...(printable ? { text: printable } : {}),
            });
            if (printable) {
                await this.cdp.send("Input.dispatchKeyEvent", {
                    type: "char",
                    key: spec.key,
                    code: spec.code,
                    windowsVirtualKeyCode: spec.vk,
                    modifiers: spec.modifiers,
                    text: printable,
                });
            }
            await this.cdp.send("Input.dispatchKeyEvent", {
                type: "keyUp",
                key: spec.key,
                code: spec.code,
                windowsVirtualKeyCode: spec.vk,
                nativeVirtualKeyCode: spec.vk,
                modifiers: spec.modifiers,
            });
            await sleep(40);
        }
        return { pressed: args.key, count: args.count ?? 1 };
    }

    async scroll(args: {
        ref?: string;
        selector?: string;
        deltaX?: number;
        deltaY?: number;
        to?: "top" | "bottom";
    }): Promise<Record<string, unknown>> {
        if (args.to) {
            const edge = args.to;
            if (args.ref || args.selector) {
                const target = await this.resolveTarget(args);
                const result = await this.callOnObject<{ top: number }>(
                    target.objectId,
                    `function (edge) {
                        let element = this;
                        while (element) {
                            const style = getComputedStyle(element);
                            if (
                                /(auto|scroll)/.test(style.overflowY) &&
                                element.scrollHeight > element.clientHeight
                            ) {
                                element.scrollTop =
                                    edge === "top" ? 0 : element.scrollHeight;
                                return { top: element.scrollTop };
                            }
                            element = element.parentElement;
                        }
                        window.scrollTo(
                            0,
                            edge === "top" ? 0 : document.body.scrollHeight
                        );
                        return { top: window.scrollY };
                    }`,
                    [edge]
                );
                await sleep(100);
                return { scrolledTo: edge, ...result };
            }
            const top = await this.cdp.evaluate<number>(
                `(() => { window.scrollTo(0, ${
                    edge === "top" ? 0 : "document.body.scrollHeight"
                }); return window.scrollY; })()`
            );
            await sleep(100);
            return { scrolledTo: edge, top };
        }

        let x = 0;
        let y = 0;
        if (args.ref || args.selector) {
            const target = await this.resolveTarget(args);
            const rect = await this.getRect(target.objectId);
            x = rect.x + rect.width / 2;
            y = rect.y + rect.height / 2;
        } else {
            const viewport = await this.cdp.evaluate<{ x: number; y: number }>(
                `({ x: window.innerWidth / 2, y: window.innerHeight / 2 })`
            );
            x = viewport.x;
            y = viewport.y;
        }
        await this.cdp.send("Input.dispatchMouseEvent", {
            type: "mouseWheel",
            x,
            y,
            deltaX: args.deltaX ?? 0,
            deltaY: args.deltaY ?? 500,
        });
        await sleep(120);
        return {
            x,
            y,
            deltaX: args.deltaX ?? 0,
            deltaY: args.deltaY ?? 500,
        };
    }

    async screenshot(args: ScreenshotArgs): Promise<{
        data?: string;
        mimeType?: string;
        path?: string;
        clip?: unknown;
    }> {
        let clip:
            | {
                  x: number;
                  y: number;
                  width: number;
                  height: number;
                  scale: number;
              }
            | undefined;
        if (args.ref || args.selector) {
            const target = await this.resolveTarget(args);
            const rect = await this.getRect(target.objectId);
            clip = {
                x: Math.max(0, rect.x),
                y: Math.max(0, rect.y),
                width: Math.max(1, rect.width),
                height: Math.max(1, rect.height),
                scale: 1,
            };
        } else if (args.fullPage) {
            const metrics = await this.cdp.send<{
                cssContentSize?: {
                    width: number;
                    height: number;
                };
                contentSize?: {
                    width: number;
                    height: number;
                };
            }>("Page.getLayoutMetrics");
            const size = metrics.cssContentSize ?? metrics.contentSize;
            if (size) {
                clip = {
                    x: 0,
                    y: 0,
                    width: size.width,
                    height: size.height,
                    scale: 1,
                };
            }
        }

        const result = await this.cdp.send<{ data: string }>(
            "Page.captureScreenshot",
            {
                format: "png",
                ...(clip ? { clip, captureBeyondViewport: true } : {}),
            }
        );
        if (args.path) {
            const output = path.isAbsolute(args.path)
                ? args.path
                : path.join(this.repoRoot, args.path);
            mkdirSync(path.dirname(output), { recursive: true });
            writeFileSync(output, Buffer.from(result.data, "base64"));
            return { path: output, clip };
        }
        return { data: result.data, mimeType: "image/png", clip };
    }

    async evaluate<T = unknown>(expression: string): Promise<T> {
        return this.cdp.evaluate<T>(expression);
    }

    async waitFor(args: WaitForArgs): Promise<Record<string, unknown>> {
        const started = Date.now();
        if (args.ms) await sleep(args.ms);
        const deadline = Date.now() + (args.timeout ?? 10000);
        const state = args.state ?? "visible";

        const check = async (): Promise<boolean> => {
            if (args.text !== undefined) {
                return this.cdp.evaluate<boolean>(
                    `document.body.innerText.includes(${JSON.stringify(args.text)})`
                );
            }
            if (args.selector) {
                return this.cdp.evaluate<boolean>(`(() => {
                    const element = document.querySelector(${JSON.stringify(args.selector)});
                    if (${JSON.stringify(state)} === "attached") return !!element;
                    if (${JSON.stringify(state)} === "detached") return !element;
                    if (!element) return false;
                    const rect = element.getBoundingClientRect();
                    const visible =
                        rect.width > 0 &&
                        rect.height > 0 &&
                        getComputedStyle(element).visibility !== "hidden";
                    return ${JSON.stringify(state)} === "hidden" ? !visible : visible;
                })()`);
            }
            return true;
        };

        while (Date.now() < deadline) {
            if (await check()) {
                return { ok: true, waitedMs: Date.now() - started };
            }
            await sleep(100);
        }
        return {
            ok: false,
            waitedMs: Date.now() - started,
            message: `Timed out waiting for ${
                args.text ?? args.selector ?? "condition"
            }`,
        };
    }
}
