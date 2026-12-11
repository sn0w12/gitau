import type {
    DragModifiers,
    DragSource,
    DropTarget,
    UniqueIdentifier,
} from "./types";
import { modifiersEqual, NO_MODIFIERS } from "./types";

export type DragStatus = "idle" | "dragging";

export interface DragSnapshot {
    status: DragStatus;
    source: DragSource | null;
    target: DropTarget | null;
    modifiers: DragModifiers;
}

const IDLE: DragSnapshot = {
    status: "idle",
    source: null,
    target: null,
    modifiers: NO_MODIFIERS,
};

function sameTarget(
    left: DropTarget | null,
    right: DropTarget | null
): boolean {
    if (left === right) return true;
    if (left === null || right === null) return false;
    return (
        left.group === right.group &&
        left.index === right.index &&
        left.insertionIndex === right.insertionIndex
    );
}

export class DragStore {
    private snapshot: DragSnapshot = IDLE;
    private listeners = new Set<() => void>();
    private landing: { group: string; id: UniqueIdentifier } | null = null;

    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    getSnapshot = (): DragSnapshot => this.snapshot;

    start(
        source: DragSource,
        modifiers: DragModifiers,
        target: DropTarget | null = null
    ): void {
        this.snapshot = {
            status: "dragging",
            source,
            target,
            modifiers,
        };
        this.emit();
    }

    setTarget(target: DropTarget | null): void {
        if (sameTarget(this.snapshot.target, target)) return;
        this.snapshot = { ...this.snapshot, target };
        this.emit();
    }

    setModifiers(modifiers: DragModifiers): void {
        if (modifiersEqual(this.snapshot.modifiers, modifiers)) return;
        this.snapshot = { ...this.snapshot, modifiers };
        this.emit();
    }

    end(): void {
        if (this.snapshot === IDLE) return;
        this.snapshot = IDLE;
        this.landing = null;
        this.emit();
    }

    beginLanding(group: string, id: UniqueIdentifier): void {
        this.landing = { group, id };
    }

    endLanding(): void {
        this.landing = null;
    }

    isLanding(group: string, id: UniqueIdentifier): boolean {
        return (
            this.landing !== null &&
            this.landing.group === group &&
            this.landing.id === id
        );
    }

    private emit(): void {
        for (const listener of this.listeners) listener();
    }
}
