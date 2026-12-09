import { X } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FramePanel } from "@/components/ui/frame";
import { useRepoAvatarByPath } from "@/hooks/repositories/use-repo-avatar";
import { repoDisplayName } from "@/hooks/repositories/use-repo-identity";

export interface WorkspaceRepoPanelProps {
    repoPath: string;
    onRemove?: (repoPath: string) => void;
}

export function WorkspaceRepoPanel({
    repoPath,
    onRemove,
}: WorkspaceRepoPanelProps) {
    const avatar = useRepoAvatarByPath(repoPath, true);

    return (
        <FramePanel className="flex items-center gap-2 p-1.5">
            <Avatar className="size-5 rounded-md">
                <AvatarImage src={avatar.icon?.dataUrl} alt="" />
                <AvatarFallback>{avatar.initial}</AvatarFallback>
            </Avatar>
            <span className="min-w-0 flex-1 truncate text-sm">
                {repoDisplayName(repoPath)}
            </span>
            {onRemove ? (
                <Button
                    aria-label={`Remove ${repoDisplayName(repoPath)} from this workspace`}
                    className="opacity-0 transition-opacity group-hover/frame:opacity-100 focus-visible:opacity-100"
                    data-dnd-no-drag
                    onClick={() => onRemove(repoPath)}
                    size="icon-2xs"
                    variant="ghost"
                >
                    <X />
                </Button>
            ) : null}
        </FramePanel>
    );
}
