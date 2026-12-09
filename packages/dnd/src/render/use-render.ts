import { cloneElement, createElement, isValidElement } from "react";
import type { JSX, ReactElement, ReactNode, Ref } from "react";

import { useMergeRefs } from "../hooks/use-merge-refs";
import { mergeProps } from "./merge-props";
import type { PropsRecord } from "./merge-props";

export type { PropsRecord } from "./merge-props";

export type RenderFn<State> = (
    props: PropsRecord,
    state: State
) => ReactElement;

export type RenderProp<State = Record<string, never>> =
    | ReactElement
    | RenderFn<State>;

type ElementType<Element extends keyof JSX.IntrinsicElements> =
    JSX.IntrinsicElements[Element] extends { ref?: Ref<infer T> | undefined }
        ? T
        : Element;

export type ComponentProps<
    Element extends keyof JSX.IntrinsicElements,
    State = Record<string, never>,
> = JSX.IntrinsicElements[Element] & {
    ref?: Ref<ElementType<Element>> | undefined;
    render?: RenderProp<State> | undefined;
    children?: ReactNode;
};

export interface UseRenderParameters<State extends object> {
    render?: RenderProp<State> | undefined;
    ref?: Ref<unknown> | Array<Ref<unknown> | undefined> | undefined;
    state?: State | undefined;
    props?: PropsRecord | undefined;
    defaultTagName?: keyof JSX.IntrinsicElements | undefined;
}

function getStateAttributes(state: PropsRecord | undefined): PropsRecord {
    const attributes: PropsRecord = {};
    if (!state) return attributes;
    for (const key in state) {
        const value = state[key];
        if (value === false || value === undefined || value === null) continue;
        const attribute = `data-${key.toLowerCase()}`;
        attributes[attribute] = value === true ? "" : String(value);
    }
    return attributes;
}

/** Renders a component's element, honoring `render`, and maps `state` keys to
 * `data-*` attributes. */
export function useRender<State extends object>(
    params: UseRenderParameters<State>
): ReactElement {
    const { render, ref, state, props = {}, defaultTagName = "div" } = params;

    const refs: Array<Ref<unknown> | undefined> = Array.isArray(ref)
        ? [...ref]
        : ref
          ? [ref]
          : [];
    const renderElement =
        render && isValidElement(render) ? (render as ReactElement) : null;
    if (renderElement) {
        refs.push((renderElement.props as { ref?: Ref<unknown> }).ref);
    }
    refs.push((props as { ref?: Ref<unknown> }).ref);
    const mergedRef = useMergeRefs(refs);

    const stateAttributes = getStateAttributes(
        state as unknown as PropsRecord | undefined
    );
    const combined: PropsRecord = {
        ...stateAttributes,
        ...props,
        ref: mergedRef,
    };
    if (combined.className === undefined) delete combined.className;
    if (combined.style === undefined) delete combined.style;

    if (typeof render === "function") {
        return render(combined, state as State);
    }
    if (renderElement) {
        return cloneElement(renderElement, combined);
    }
    return createElement(defaultTagName, combined as Record<string, unknown>);
}

export { mergeProps };
