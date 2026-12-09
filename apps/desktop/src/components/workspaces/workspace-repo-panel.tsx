import { X } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FramePanel } from "@/components/ui/frame";
import { useRepoAvatarByPath } from "@/hooks/repositories/use-repo-avatar";
import { repoDisplayName } from "@/hooks/repositories/use-repo-identity";

export interface WorkspaceRepoPanelProps {
    repoPath: string;
    onRemove?: (repoPath: string) => void;
    ghost?: boolean;
}

export function WorkspaceRepoPanel({
    repoPath,
    onRemove,
    ghost = false,
}: WorkspaceRepoPanelProps) {
    const avatar = useRepoAvatarByPath(repoPath, true);

    return (
        <div
            aria-hidden={ghost || undefined}
            data-repo-panel={ghost ? undefined : repoPath}
            className={
                ghost
                    ? "pointer-events-none select-none"
                    : "cursor-grab active:cursor-grabbing"
            }
            onDragStart={ghost ? undefined : (event) => event.preventDefault()}
        >
            <FramePanel className="flex items-center gap-2 p-1.5">
                <Avatar className="size-5 rounded-md">
                    <AvatarImage src={avatar.icon?.dataUrl} alt="" />
                    <AvatarFallback>{avatar.initial}</AvatarFallback>
                </Avatar>
                <span className="min-w-0 flex-1 truncate text-sm">
                    {repoDisplayName(repoPath)}
                </span>
                {onRemove && !ghost ? (
                    <Button
                        aria-label={`Remove ${repoDisplayName(repoPath)} from this workspace`}
                        className="opacity-0 transition-opacity group-hover/frame:opacity-100 focus-visible:opacity-100"
                        onClick={() => onRemove(repoPath)}
                        size="icon-2xs"
                        variant="destructive-ghost"
                    >
                        <X />
                    </Button>
                ) : null}
            </FramePanel>
        </div>
    );
}
