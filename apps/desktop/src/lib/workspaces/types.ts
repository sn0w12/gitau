export const UNFILED_FRAME_ID = "__unfiled";

export interface Workspace {
    id: string;
    name: string;
    repoPaths: string[];
}

export interface RepoDrop {
    repoPath: string;
    fromFrameId: string;
    toFrameId: string;
    toIndex: number;
    copy: boolean;
}

export type WorkspaceNameError = "empty" | "duplicate";
