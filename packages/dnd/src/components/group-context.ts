import { createContext, useContext } from "react";

import type { Accept, DragAxis } from "../core/types";

export interface SortableGroupContextValue {
    id: string;
    axis: DragAxis;
    accept: Accept | undefined;
}

export const SortableGroupContext =
    createContext<SortableGroupContextValue | null>(null);

export function useSortableGroupContext(): SortableGroupContextValue | null {
    return useContext(SortableGroupContext);
}
