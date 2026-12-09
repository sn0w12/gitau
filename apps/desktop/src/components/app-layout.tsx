import type { ReactNode } from "react";

import { ConfirmProvider } from "@/contexts/confirm-context";
import { WorkspacesDialogProvider } from "@/contexts/workspaces-dialog-context";
import { useInputModality } from "@/hooks/use-input-modality";
import { useInsetBackdropClip } from "@/hooks/use-inset-backdrop-clip";

import { AppCommand } from "./app-command";
import { AppShortcuts } from "./app-shortcuts";
import { AppShortcutsHelp } from "./app-shortcuts-help";
import { AppSidebar } from "./app-sidebar";
import { ExternalLinkGuard } from "./external-link-guard";
import { OnboardingDialog } from "./onboarding-dialog";
import { SelectionContextMenu } from "./selection/selection-context-menu";
import { Titlebar } from "./titlebar";
import { ModalBackdrop } from "./ui/modal-backdrop";
import { SidebarInset, SidebarProvider } from "./ui/sidebar";
import { ToastProvider } from "./ui/toast";
import { UpdateChecker } from "./updates/update-checker";

export function AppLayout({ children }: { children: ReactNode }) {
    useInsetBackdropClip();
    useInputModality();

    return (
        <div className="w-vw flex h-svh flex-col bg-sidebar">
            <ModalBackdrop />
            <ToastProvider>
                <ConfirmProvider>
                    <WorkspacesDialogProvider>
                        <AppShortcuts />
                        <Titlebar />
                        <SidebarProvider
                            open={false}
                            className="min-h-0 flex-1"
                        >
                            <AppSidebar />
                            <SidebarInset className="min-h-0">
                                <div className="min-h-0 flex-1 overflow-hidden">
                                    <ExternalLinkGuard />
                                    <SelectionContextMenu />
                                    <AppCommand />
                                    <AppShortcutsHelp />
                                    <UpdateChecker />
                                    <OnboardingDialog />
                                    {children}
                                </div>
                            </SidebarInset>
                        </SidebarProvider>
                    </WorkspacesDialogProvider>
                </ConfirmProvider>
            </ToastProvider>
        </div>
    );
}
