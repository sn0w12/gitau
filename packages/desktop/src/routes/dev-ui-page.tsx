import {
    AlignLeft,
    Bold,
    Check,
    ChevronDown,
    CircleAlert,
    CircleCheck,
    Copy,
    Ellipsis,
    FolderGit2,
    Inbox,
    Italic,
    Plus,
    Search,
    Settings,
    Trash2,
    Underline,
    User,
} from "lucide-react";
import { useState } from "react";

import { AnimatedSize } from "@/components/ui/animated-size";
import {
    Autocomplete,
    AutocompleteEmpty,
    AutocompleteInput,
    AutocompleteItem,
    AutocompleteList,
    AutocompletePopup,
} from "@/components/ui/autocomplete";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { BlurCrossfade } from "@/components/ui/blur-crossfade";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardAction,
    CardDescription,
    CardFooter,
    CardFrame,
    CardFrameAction,
    CardFrameFooter,
    CardFrameHeader,
    CardFrameTitle,
    CardHeader,
    CardPanel,
    CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Collapsible,
    CollapsiblePanel,
    CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
    Combobox,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
    ComboboxPopup,
} from "@/components/ui/combobox";
import {
    Command,
    CommandDialog,
    CommandDialogPopup,
    CommandEmpty,
    CommandFooter,
    CommandInput,
    CommandItem,
    CommandList,
    CommandPanel,
} from "@/components/ui/command";
import {
    ContextMenu,
    ContextMenuItem,
    ContextMenuPopup,
    ContextMenuSeparator,
    ContextMenuShortcut,
    ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
    Dialog,
    DialogDescription,
    DialogHeader,
    DialogPanel,
    DialogPopup,
    DialogTitle,
} from "@/components/ui/dialog";
import { DialogActions } from "@/components/ui/dialog-actions";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "@/components/ui/empty";
import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
} from "@/components/ui/field";
import { Fieldset, FieldsetLegend } from "@/components/ui/fieldset";
import { Form } from "@/components/ui/form";
import {
    Frame,
    FrameDescription,
    FrameFooter,
    FrameHeader,
    FramePanel,
    FrameTitle,
} from "@/components/ui/frame";
import { GridProgress } from "@/components/ui/grid-progress";
import { Group, GroupSeparator, GroupText } from "@/components/ui/group";
import { Input } from "@/components/ui/input";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
    InputGroupText,
} from "@/components/ui/input-group";
import {
    InsetInput,
    InsetInputAddition,
    InsetInputInput,
    InsetInputValue,
} from "@/components/ui/inset-input";
import { Kbd, KeyboardShortcut } from "@/components/ui/kbd";
import {
    Menu,
    MenuCheckboxItem,
    MenuGroup,
    MenuGroupLabel,
    MenuItem,
    MenuPopup,
    MenuRadioGroup,
    MenuRadioItem,
    MenuSeparator,
    MenuShortcutBinding,
    MenuSub,
    MenuSubPopup,
    MenuSubTrigger,
    MenuTrigger,
} from "@/components/ui/menu";
import {
    NumberField,
    NumberFieldDecrement,
    NumberFieldGroup,
    NumberFieldIncrement,
    NumberFieldInput,
    NumberFieldScrubArea,
} from "@/components/ui/number-field";
import {
    Popover,
    PopoverDescription,
    PopoverPopup,
    PopoverTitle,
    PopoverTrigger,
} from "@/components/ui/popover";
import {
    Progress,
    ProgressIndicator,
    ProgressLabel,
    ProgressTrack,
    ProgressValue,
} from "@/components/ui/progress";
import {
    ResizableHandle,
    ResizablePanel,
    ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Scritto } from "@/components/ui/scritto";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    Select,
    SelectItem,
    SelectPopup,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
    Sheet,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetPanel,
    SheetPopup,
    SheetTitle,
} from "@/components/ui/sheet";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuBadge,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
    SidebarSeparator,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Swap } from "@/components/ui/swap";
import { Switch, SwitchIndicator } from "@/components/ui/switch";
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { ScrollTextarea, Textarea } from "@/components/ui/textarea";
import { toastManager } from "@/components/ui/toast";
import { Toggle } from "@/components/ui/toggle";
import {
    Toolbar,
    ToolbarButton,
    ToolbarGroup,
    ToolbarSeparator,
} from "@/components/ui/toolbar";
import {
    Tooltip,
    TooltipPopup,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";

const FRAMEWORKS = [
    { label: "React", value: "react" },
    { label: "Vue", value: "vue" },
    { label: "Svelte", value: "svelte" },
    { label: "Solid", value: "solid" },
];

const COMMANDS = [
    { label: "New repository", value: "new" },
    { label: "Clone repository", value: "clone" },
    { label: "Open settings", value: "settings" },
];

const TOASTS = [
    { label: "Success", type: "success" },
    { label: "Error", type: "error" },
    { label: "Info", type: "info" },
    { label: "Warning", type: "warning" },
] as const;

export function DevUiPage() {
    return (
        <div className="size-full overflow-y-auto">
            <div className="mx-auto max-w-6xl p-2">
                <Frame>
                    <Section title="Actions">
                        <ButtonDemo />
                        <ToggleDemo />
                        <BadgeDemo />
                        <GroupDemo />
                        <ToolbarDemo />
                        <KbdDemo />
                    </Section>

                    <Section title="Forms">
                        <FieldDemo />
                        <InputDemo />
                        <InputGroupDemo />
                        <InsetInputDemo />
                        <TextareaDemo />
                        <NumberFieldDemo />
                        <SelectionDemo />
                        <SelectDemo />
                        <ComboboxDemo />
                        <AutocompleteDemo />
                        <FormDemo />
                        <FieldsetDemo />
                    </Section>

                    <Section title="Overlays">
                        <DialogDemo />
                        <SheetDemo />
                        <PopoverDemo />
                        <TooltipDemo />
                        <MenuDemo />
                        <ContextMenuDemo />
                        <CommandDemo />
                        <ToastDemo />
                    </Section>

                    <Section title="Data display">
                        <TableDemo />
                        <AvatarDemo />
                        <ProgressDemo />
                        <GridProgressDemo />
                        <LoadingDemo />
                        <EmptyDemo />
                        <SeparatorDemo />
                    </Section>

                    <Section title="Layout">
                        <CardDemo />
                        <CardFrameDemo />
                        <FrameDemo />
                        <TabsDemo />
                        <CollapsibleDemo />
                        <ScrollAreaDemo />
                        <ResizableDemo />
                        <SidebarDemo />
                    </Section>

                    <Section title="Motion">
                        <AnimatedSizeDemo />
                        <SwapDemo />
                        <BlurCrossfadeDemo />
                        <ScrittoDemo />
                    </Section>
                </Frame>
            </div>
        </div>
    );
}

function Section({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <FramePanel className="p-5">
            <h2 className="mb-5 text-base font-semibold">{title}</h2>
            <div className="columns-1 gap-x-8 md:columns-2">{children}</div>
        </FramePanel>
    );
}

function Demo({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <div className="mb-7 break-inside-avoid">
            <h3 className="mb-3 text-xs font-medium text-muted-foreground">
                {title}
            </h3>
            <div className="flex flex-col gap-3">{children}</div>
        </div>
    );
}

function ButtonDemo() {
    return (
        <Demo title="Button">
            <div className="flex flex-wrap gap-2">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="link">Link</Button>
                <Button variant="destructive">Destructive</Button>
                <Button variant="info">Info</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <Button size="xs">xs</Button>
                <Button size="sm">sm</Button>
                <Button size="lg">lg</Button>
                <Button size="xl">xl</Button>
                <Button size="icon" aria-label="Add">
                    <Plus />
                </Button>
                <Button size="icon-sm" aria-label="Search">
                    <Search />
                </Button>
                <Button loading>Loading</Button>
                <Button disabled>Disabled</Button>
            </div>
        </Demo>
    );
}

function ToggleDemo() {
    return (
        <Demo title="Toggle">
            <div className="flex flex-wrap items-center gap-2">
                <Toggle aria-label="Bold">
                    <Bold />
                </Toggle>
                <Toggle variant="outline" aria-label="Italic">
                    <Italic />
                </Toggle>
                <Toggle size="sm" aria-label="Underline">
                    <Underline />
                </Toggle>
                <Toggle variant="outline">
                    <AlignLeft />
                    Align left
                </Toggle>
            </div>
        </Demo>
    );
}

const BADGE_VARIANTS = [
    "default",
    "secondary",
    "outline",
    "info",
    "infoFull",
    "success",
    "warning",
    "error",
    "destructive",
] as const;

function BadgeDemo() {
    return (
        <Demo title="Badge">
            <div className="flex flex-wrap gap-2">
                {BADGE_VARIANTS.map((variant) => (
                    <Badge key={variant} variant={variant}>
                        {variant}
                    </Badge>
                ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <Badge size="sm">sm</Badge>
                <Badge>default</Badge>
                <Badge size="lg">lg</Badge>
            </div>
        </Demo>
    );
}

function GroupDemo() {
    return (
        <Demo title="Group">
            <Group>
                <Button variant="outline">Left</Button>
                <GroupSeparator />
                <Button variant="outline">Middle</Button>
                <GroupSeparator />
                <Button variant="outline">Right</Button>
            </Group>
            <Group>
                <GroupText>
                    <User />
                    Members
                </GroupText>
                <Button variant="outline">Invite</Button>
            </Group>
        </Demo>
    );
}

function ToolbarDemo() {
    return (
        <Demo title="Toolbar">
            <Toolbar aria-label="Text formatting">
                <ToolbarGroup>
                    <ToolbarButton
                        aria-label="Bold"
                        render={<Button size="icon-sm" variant="ghost" />}
                    >
                        <Bold />
                    </ToolbarButton>
                    <ToolbarButton
                        aria-label="Italic"
                        render={<Button size="icon-sm" variant="ghost" />}
                    >
                        <Italic />
                    </ToolbarButton>
                    <ToolbarButton
                        aria-label="Underline"
                        render={<Button size="icon-sm" variant="ghost" />}
                    >
                        <Underline />
                    </ToolbarButton>
                </ToolbarGroup>
                <ToolbarSeparator />
                <ToolbarGroup>
                    <ToolbarButton
                        aria-label="Align left"
                        render={<Button size="icon-sm" variant="ghost" />}
                    >
                        <AlignLeft />
                    </ToolbarButton>
                </ToolbarGroup>
            </Toolbar>
        </Demo>
    );
}

function KbdDemo() {
    return (
        <Demo title="Kbd">
            <div className="flex flex-wrap items-center gap-3 text-sm">
                <Kbd>Esc</Kbd>
                <KeyboardShortcut shortcut="mod+k" />
                <KeyboardShortcut shortcut="mod+shift+p" />
            </div>
        </Demo>
    );
}

function FieldDemo() {
    return (
        <Demo title="Field">
            <Field>
                <FieldLabel>Repository name</FieldLabel>
                <Input defaultValue="gitau" />
                <FieldDescription>
                    Used for the folder name on disk.
                </FieldDescription>
            </Field>
            <Field>
                <FieldLabel>Remote URL</FieldLabel>
                <Input aria-invalid defaultValue="not a url" />
                <FieldError match>Enter a valid repository URL</FieldError>
            </Field>
        </Demo>
    );
}

function InputDemo() {
    return (
        <Demo title="Input">
            <Input size="sm" placeholder="Small" />
            <Input placeholder="Default" />
            <Input size="lg" placeholder="Large" />
            <Input disabled placeholder="Disabled" />
        </Demo>
    );
}

function InputGroupDemo() {
    return (
        <Demo title="Input group">
            <InputGroup>
                <InputGroupAddon>
                    <Search />
                </InputGroupAddon>
                <InputGroupInput placeholder="Search repositories..." />
                <InputGroupAddon align="inline-end">
                    <Kbd>K</Kbd>
                </InputGroupAddon>
            </InputGroup>
            <InputGroup>
                <InputGroupAddon>
                    <InputGroupText>https://</InputGroupText>
                </InputGroupAddon>
                <InputGroupInput defaultValue="github.com" />
                <InputGroupAddon align="inline-end">
                    <Button size="xs" variant="ghost">
                        Check
                    </Button>
                </InputGroupAddon>
            </InputGroup>
        </Demo>
    );
}

function InsetInputDemo() {
    return (
        <Demo title="Inset input">
            <InsetInput>
                <InsetInputAddition
                    align="inline-start"
                    className="px-2 text-xs text-muted-foreground"
                >
                    Zoom
                </InsetInputAddition>
                <InsetInputValue className="px-2 text-sm">100%</InsetInputValue>
                <InsetInputAddition align="inline-end">
                    <Check />
                </InsetInputAddition>
            </InsetInput>
            <InsetInput>
                <InsetInputAddition
                    align="inline-start"
                    className="px-2 text-xs text-muted-foreground"
                >
                    Name
                </InsetInputAddition>
                <InsetInputInput defaultValue="gitau" />
                <InsetInputAddition align="inline-end">
                    <Button size="icon-sm" variant="ghost" aria-label="Copy">
                        <Copy />
                    </Button>
                </InsetInputAddition>
            </InsetInput>
        </Demo>
    );
}

function TextareaDemo() {
    return (
        <Demo title="Textarea">
            <Textarea placeholder="Leave a comment..." />
            <ScrollTextarea
                className="h-24"
                defaultValue={"Line one\nLine two\nLine three\nLine four"}
            />
        </Demo>
    );
}

function NumberFieldDemo() {
    return (
        <Demo title="Number field">
            <NumberField defaultValue={3} min={0} max={10}>
                <NumberFieldScrubArea label="Retries" />
                <NumberFieldGroup>
                    <NumberFieldDecrement />
                    <NumberFieldInput />
                    <NumberFieldIncrement />
                </NumberFieldGroup>
            </NumberField>
        </Demo>
    );
}

function SelectionDemo() {
    return (
        <Demo title="Checkbox and switch">
            <Field>
                <FieldLabel className="font-normal">
                    <Checkbox defaultChecked />
                    Remember this device
                </FieldLabel>
            </Field>
            <Field>
                <FieldLabel className="font-normal">
                    <Checkbox />
                    Share anonymous usage data
                </FieldLabel>
            </Field>
            <Field>
                <FieldLabel className="font-normal">
                    <Checkbox disabled defaultChecked />
                    Locked on
                </FieldLabel>
            </Field>
            <Separator />
            <Field>
                <FieldLabel className="font-normal">
                    <Switch defaultChecked />
                    Notifications
                </FieldLabel>
            </Field>
            <Field>
                <FieldLabel className="font-normal">
                    <Switch />
                    Auto-fetch
                </FieldLabel>
            </Field>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <SwitchIndicator checked />
                <SwitchIndicator checked={false} />
                Static indicator
            </div>
        </Demo>
    );
}

function SelectDemo() {
    return (
        <Demo title="Select">
            <Select items={FRAMEWORKS}>
                <SelectTrigger>
                    <SelectValue placeholder="Select framework" />
                </SelectTrigger>
                <SelectPopup>
                    {FRAMEWORKS.map((framework) => (
                        <SelectItem key={framework.value} value={framework}>
                            {framework.label}
                        </SelectItem>
                    ))}
                </SelectPopup>
            </Select>
        </Demo>
    );
}

function ComboboxDemo() {
    return (
        <Demo title="Combobox">
            <Combobox items={FRAMEWORKS}>
                <ComboboxInput placeholder="Search frameworks..." showClear />
                <ComboboxPopup>
                    <ComboboxEmpty>No frameworks found.</ComboboxEmpty>
                    <ComboboxList>
                        {(framework: (typeof FRAMEWORKS)[number]) => (
                            <ComboboxItem
                                key={framework.value}
                                value={framework}
                            >
                                {framework.label}
                            </ComboboxItem>
                        )}
                    </ComboboxList>
                </ComboboxPopup>
            </Combobox>
        </Demo>
    );
}

function AutocompleteDemo() {
    return (
        <Demo title="Autocomplete">
            <Autocomplete items={FRAMEWORKS}>
                <AutocompleteInput
                    aria-label="Search frameworks"
                    placeholder="Search frameworks..."
                    showClear
                    startAddon={<Search />}
                />
                <AutocompletePopup>
                    <AutocompleteEmpty>No frameworks found.</AutocompleteEmpty>
                    <AutocompleteList>
                        {(framework: (typeof FRAMEWORKS)[number]) => (
                            <AutocompleteItem
                                key={framework.value}
                                value={framework}
                            >
                                {framework.label}
                            </AutocompleteItem>
                        )}
                    </AutocompleteList>
                </AutocompletePopup>
            </Autocomplete>
        </Demo>
    );
}

function FormDemo() {
    return (
        <Demo title="Form">
            <Form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    toastManager.add({
                        title: "Form submitted",
                        description: "The handler ran.",
                        type: "success",
                    });
                }}
            >
                <Field>
                    <FieldLabel>Display name</FieldLabel>
                    <Input name="displayName" placeholder="Ada Lovelace" />
                </Field>
                <Button type="submit" className="self-start">
                    Submit
                </Button>
            </Form>
        </Demo>
    );
}

function FieldsetDemo() {
    return (
        <Demo title="Fieldset">
            <Fieldset className="flex flex-col gap-4">
                <FieldsetLegend>Notifications</FieldsetLegend>
                <Field>
                    <FieldLabel className="font-normal">
                        <Switch defaultChecked />
                        Pull request reviews
                    </FieldLabel>
                </Field>
                <Field>
                    <FieldLabel className="font-normal">
                        <Switch defaultChecked />
                        Issue mentions
                    </FieldLabel>
                </Field>
            </Fieldset>
        </Demo>
    );
}

function DialogDemo() {
    const [open, setOpen] = useState(false);

    return (
        <Demo title="Dialog">
            <Button variant="outline" onClick={() => setOpen(true)}>
                Open dialog
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogPopup showCloseButton>
                    <DialogHeader>
                        <DialogTitle>Delete branch</DialogTitle>
                        <DialogDescription>
                            This removes the branch locally. The remote copy is
                            left alone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogPanel className="space-y-4 text-sm">
                        <p>
                            Any commits that only exist on this branch become
                            unreachable.
                        </p>
                        <Field>
                            <FieldLabel>
                                Type the branch name to confirm
                            </FieldLabel>
                            <Input placeholder="feature/login" />
                        </Field>
                    </DialogPanel>
                    <DialogActions
                        onCancel={() => setOpen(false)}
                        submitLabel="Delete"
                        submitVariant="destructive"
                        onSubmit={() => {
                            setOpen(false);
                            toastManager.add({
                                title: "Branch deleted",
                                type: "success",
                            });
                        }}
                    />
                </DialogPopup>
            </Dialog>
        </Demo>
    );
}

type SheetSide = "right" | "left" | "bottom";

function SheetDemo() {
    const [sheet, setSheet] = useState<{
        side: SheetSide;
        inset: boolean;
    } | null>(null);

    const openSheet = (side: SheetSide, inset = false) => {
        setSheet({ side, inset });
    };

    return (
        <Demo title="Sheet">
            <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => openSheet("right")}>
                    Right
                </Button>
                <Button variant="outline" onClick={() => openSheet("left")}>
                    Left
                </Button>
                <Button variant="outline" onClick={() => openSheet("bottom")}>
                    Bottom
                </Button>
                <Button
                    variant="outline"
                    onClick={() => openSheet("right", true)}
                >
                    Inset
                </Button>
            </div>
            <Sheet
                open={sheet !== null}
                onOpenChange={(open) => {
                    if (!open) setSheet(null);
                }}
            >
                <SheetPopup
                    side={sheet?.side ?? "right"}
                    variant={sheet?.inset ? "inset" : "default"}
                >
                    <SheetHeader>
                        <SheetTitle>Repository details</SheetTitle>
                        <SheetDescription>
                            A panel that slides in from the edge of the window.
                        </SheetDescription>
                    </SheetHeader>
                    <SheetPanel className="space-y-3 text-sm">
                        <p>Default branch: main</p>
                        <p>Last fetched: 4 minutes ago</p>
                        <p>Open changes: 12</p>
                    </SheetPanel>
                    <SheetFooter>
                        <Button
                            variant="secondary"
                            onClick={() => setSheet(null)}
                        >
                            Close
                        </Button>
                    </SheetFooter>
                </SheetPopup>
            </Sheet>
        </Demo>
    );
}

function PopoverDemo() {
    return (
        <Demo title="Popover">
            <Popover>
                <PopoverTrigger render={<Button variant="outline" />}>
                    Open popover
                </PopoverTrigger>
                <PopoverPopup className="w-64">
                    <div className="space-y-2 p-2">
                        <PopoverTitle>Branch protection</PopoverTitle>
                        <PopoverDescription>
                            Required checks run before a pull request can merge.
                        </PopoverDescription>
                    </div>
                </PopoverPopup>
            </Popover>
        </Demo>
    );
}

function TooltipDemo() {
    return (
        <TooltipProvider>
            <Demo title="Tooltip">
                <div className="flex flex-wrap gap-2">
                    {(["top", "right", "bottom", "left"] as const).map(
                        (side) => (
                            <Tooltip key={side}>
                                <TooltipTrigger
                                    render={
                                        <Button variant="outline">
                                            {side}
                                        </Button>
                                    }
                                />
                                <TooltipPopup side={side}>
                                    Tooltip on {side}
                                </TooltipPopup>
                            </Tooltip>
                        )
                    )}
                </div>
                <Tooltip>
                    <TooltipTrigger
                        render={
                            <Button
                                size="icon"
                                variant="ghost"
                                aria-label="Settings"
                            >
                                <Settings />
                            </Button>
                        }
                    />
                    <TooltipPopup>Settings</TooltipPopup>
                </Tooltip>
            </Demo>
        </TooltipProvider>
    );
}

function MenuDemo() {
    return (
        <Demo title="Menu">
            <Menu>
                <MenuTrigger
                    render={<Button variant="outline">Open menu</Button>}
                />
                <MenuPopup align="start">
                    <MenuGroup>
                        <MenuGroupLabel>Repository</MenuGroupLabel>
                        <MenuItem>
                            <FolderGit2 />
                            Open in new tab
                            <MenuShortcutBinding shortcut="mod+o" />
                        </MenuItem>
                        <MenuItem>
                            <Copy />
                            Copy path
                        </MenuItem>
                    </MenuGroup>
                    <MenuSeparator />
                    <MenuCheckboxItem defaultChecked>
                        Show hidden files
                    </MenuCheckboxItem>
                    <MenuSeparator />
                    <MenuRadioGroup defaultValue="main">
                        <MenuRadioItem value="main">main</MenuRadioItem>
                        <MenuRadioItem value="develop">develop</MenuRadioItem>
                    </MenuRadioGroup>
                    <MenuSeparator />
                    <MenuSub>
                        <MenuSubTrigger>
                            <Settings />
                            More
                        </MenuSubTrigger>
                        <MenuSubPopup>
                            <MenuItem variant="destructive">
                                <Trash2 />
                                Remove repository
                            </MenuItem>
                        </MenuSubPopup>
                    </MenuSub>
                </MenuPopup>
            </Menu>
        </Demo>
    );
}

function ContextMenuDemo() {
    return (
        <Demo title="Context menu">
            <ContextMenu>
                <ContextMenuTrigger>
                    <div className="flex h-28 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                        Right-click here
                    </div>
                </ContextMenuTrigger>
                <ContextMenuPopup>
                    <ContextMenuItem>
                        <Copy />
                        Copy
                        <ContextMenuShortcut shortcut="mod+c" />
                    </ContextMenuItem>
                    <ContextMenuItem>
                        <Search />
                        Find
                    </ContextMenuItem>
                    <ContextMenuSeparator />
                    <ContextMenuItem variant="destructive">
                        <Trash2 />
                        Delete
                    </ContextMenuItem>
                </ContextMenuPopup>
            </ContextMenu>
        </Demo>
    );
}

function CommandDemo() {
    const [open, setOpen] = useState(false);

    return (
        <Demo title="Command">
            <Button variant="outline" onClick={() => setOpen(true)}>
                <Search />
                Open command palette
            </Button>
            <CommandDialog open={open} onOpenChange={setOpen}>
                <CommandDialogPopup>
                    <Command items={COMMANDS}>
                        <CommandInput placeholder="Search commands..." />
                        <CommandPanel>
                            <CommandEmpty>No commands found.</CommandEmpty>
                            <CommandList>
                                {(command: (typeof COMMANDS)[number]) => (
                                    <CommandItem
                                        key={command.value}
                                        value={command.value}
                                        onClick={() => {
                                            setOpen(false);
                                            toastManager.add({
                                                title: command.label,
                                                type: "info",
                                            });
                                        }}
                                    >
                                        <span className="flex-1">
                                            {command.label}
                                        </span>
                                    </CommandItem>
                                )}
                            </CommandList>
                        </CommandPanel>
                        <CommandFooter>
                            <span>Type to filter commands</span>
                            <span className="flex items-center gap-1">
                                <Kbd>Esc</Kbd>
                                Close
                            </span>
                        </CommandFooter>
                    </Command>
                </CommandDialogPopup>
            </CommandDialog>
        </Demo>
    );
}

function ToastDemo() {
    return (
        <Demo title="Toast">
            <div className="flex flex-wrap gap-2">
                {TOASTS.map((toast) => (
                    <Button
                        key={toast.type}
                        variant="outline"
                        onClick={() =>
                            toastManager.add({
                                title: `${toast.label} toast`,
                                description:
                                    "Triggered from the components page.",
                                type: toast.type,
                            })
                        }
                    >
                        {toast.label}
                    </Button>
                ))}
            </div>
        </Demo>
    );
}

function TableDemo() {
    return (
        <Demo title="Table">
            <Table variant="card">
                <TableHeader>
                    <TableRow>
                        <TableHead>Branch</TableHead>
                        <TableHead>Author</TableHead>
                        <TableHead className="text-right">Changes</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow>
                        <TableCell className="font-medium">main</TableCell>
                        <TableCell>Ada</TableCell>
                        <TableCell className="text-right">0</TableCell>
                    </TableRow>
                    <TableRow>
                        <TableCell className="font-medium">
                            feature/login
                        </TableCell>
                        <TableCell>Grace</TableCell>
                        <TableCell className="text-right">12</TableCell>
                    </TableRow>
                    <TableRow>
                        <TableCell className="font-medium">fix/typo</TableCell>
                        <TableCell>Linus</TableCell>
                        <TableCell className="text-right">1</TableCell>
                    </TableRow>
                </TableBody>
                <TableFooter>
                    <TableRow>
                        <TableCell colSpan={2}>Total</TableCell>
                        <TableCell className="text-right">13</TableCell>
                    </TableRow>
                </TableFooter>
                <TableCaption>Three local branches.</TableCaption>
            </Table>
        </Demo>
    );
}

function AvatarDemo() {
    return (
        <Demo title="Avatar">
            <div className="flex items-center gap-3">
                <Avatar>
                    <AvatarFallback>AL</AvatarFallback>
                </Avatar>
                <Avatar className="size-10">
                    <AvatarFallback>GH</AvatarFallback>
                </Avatar>
                <Avatar className="size-12 text-sm">
                    <AvatarFallback>LC</AvatarFallback>
                </Avatar>
            </div>
        </Demo>
    );
}

function ProgressDemo() {
    return (
        <Demo title="Progress">
            <Progress value={64}>
                <div className="flex items-center justify-between text-sm">
                    <ProgressLabel>Uploading objects</ProgressLabel>
                    <ProgressValue />
                </div>
                <ProgressTrack>
                    <ProgressIndicator />
                </ProgressTrack>
            </Progress>
            <Progress value={null}>
                <ProgressLabel>Resolving deltas</ProgressLabel>
                <ProgressTrack>
                    <ProgressIndicator />
                </ProgressTrack>
            </Progress>
        </Demo>
    );
}

function GridProgressDemo() {
    return (
        <Demo title="Grid progress">
            <GridProgress value={63} size={{ cols: 12, rows: 4 }} />
            <GridProgress value={20} size={{ cols: 12, rows: 4 }} />
        </Demo>
    );
}

function LoadingDemo() {
    return (
        <Demo title="Spinner and skeleton">
            <div className="flex items-center gap-3">
                <Spinner className="size-4" />
                <Spinner className="size-6" />
                <Spinner className="size-8" />
            </div>
            <div className="space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-1/2" />
            </div>
        </Demo>
    );
}

function EmptyDemo() {
    return (
        <Demo title="Empty">
            <Empty className="border-y py-8">
                <EmptyHeader>
                    <EmptyMedia variant="icon">
                        <FolderGit2 />
                    </EmptyMedia>
                    <EmptyTitle>No repositories yet</EmptyTitle>
                    <EmptyDescription>
                        Add a repository from disk or clone one from a remote.
                    </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                    <Button variant="secondary">
                        <Plus />
                        Add repository
                    </Button>
                </EmptyContent>
            </Empty>
        </Demo>
    );
}

function SeparatorDemo() {
    return (
        <Demo title="Separator">
            <div className="space-y-2 text-sm">
                <p>Above</p>
                <Separator />
                <p>Below</p>
            </div>
            <div className="flex h-6 items-center gap-3 text-sm">
                <span>Left</span>
                <Separator orientation="vertical" />
                <span>Right</span>
            </div>
        </Demo>
    );
}

function CardDemo() {
    return (
        <Demo title="Card">
            <Card>
                <CardHeader>
                    <CardTitle>Repository</CardTitle>
                    <CardDescription>octocat/Hello-World</CardDescription>
                    <CardAction>
                        <Badge variant="success">Clean</Badge>
                    </CardAction>
                </CardHeader>
                <CardPanel className="space-y-2 text-sm text-muted-foreground">
                    <p>Branch main is up to date with origin/main.</p>
                    <p>Last commit 4 minutes ago.</p>
                </CardPanel>
                <CardFooter>
                    <Button size="sm" variant="outline">
                        Open
                    </Button>
                </CardFooter>
            </Card>
        </Demo>
    );
}

function CardFrameDemo() {
    return (
        <Demo title="Card frame">
            <CardFrame>
                <CardFrameHeader>
                    <CardFrameTitle>Worktree</CardFrameTitle>
                    <CardFrameAction>
                        <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label="More"
                        >
                            <Ellipsis />
                        </Button>
                    </CardFrameAction>
                </CardFrameHeader>
                <Card>
                    <CardPanel className="text-sm">
                        Branch: feature/login
                    </CardPanel>
                </Card>
                <Card>
                    <CardPanel className="text-sm">Branch: fix/typo</CardPanel>
                </Card>
                <CardFrameFooter className="text-xs text-muted-foreground">
                    Two linked worktrees.
                </CardFrameFooter>
            </CardFrame>
        </Demo>
    );
}

function FrameDemo() {
    return (
        <Demo title="Frame">
            <Frame>
                <FramePanel>
                    <FrameHeader>
                        <FrameTitle>Fetch</FrameTitle>
                        <FrameDescription>
                            Download objects from origin.
                        </FrameDescription>
                    </FrameHeader>
                    <FrameFooter>
                        <Button size="sm" variant="outline">
                            Run fetch
                        </Button>
                    </FrameFooter>
                </FramePanel>
                <FramePanel>
                    <FrameHeader>
                        <FrameTitle>Pull</FrameTitle>
                        <FrameDescription>
                            Fetch and fast-forward the current branch.
                        </FrameDescription>
                    </FrameHeader>
                </FramePanel>
            </Frame>
        </Demo>
    );
}

function TabsDemo() {
    return (
        <Demo title="Tabs">
            <Tabs defaultValue="changes">
                <TabsList>
                    <TabsTab value="changes">Changes</TabsTab>
                    <TabsTab value="history">History</TabsTab>
                    <TabsTab value="stashes">Stashes</TabsTab>
                </TabsList>
                <TabsPanel
                    value="changes"
                    className="rounded-lg border p-3 text-sm text-muted-foreground"
                >
                    Default tabs with a sliding indicator.
                </TabsPanel>
            </Tabs>
            <div className="flex flex-col gap-6">
                <Tabs defaultValue="one">
                    <TabsList variant="underline">
                        <TabsTab value="one">One</TabsTab>
                        <TabsTab value="two">Two</TabsTab>
                    </TabsList>
                    <TabsPanel
                        value="one"
                        className="pt-2 text-sm text-muted-foreground"
                    >
                        Underline variant.
                    </TabsPanel>
                </Tabs>
                <Tabs defaultValue="one">
                    <TabsList variant="dot">
                        <TabsTab value="one" aria-label="One" />
                        <TabsTab value="two" aria-label="Two" />
                        <TabsTab value="three" aria-label="Three" />
                    </TabsList>
                    <TabsPanel
                        value="one"
                        className="pt-2 text-sm text-muted-foreground"
                    >
                        Dot variant.
                    </TabsPanel>
                </Tabs>
            </div>
        </Demo>
    );
}

function CollapsibleDemo() {
    return (
        <Demo title="Collapsible">
            <Collapsible className="overflow-hidden rounded-lg border">
                <CollapsibleTrigger
                    render={
                        <Button
                            variant="ghost"
                            className="group w-full justify-between rounded-none"
                        >
                            Advanced options
                            <ChevronDown
                                aria-hidden="true"
                                className="transition-transform group-data-[panel-open]:rotate-180"
                            />
                        </Button>
                    }
                />
                <CollapsiblePanel>
                    <div className="space-y-3 border-t p-3">
                        <p className="text-sm text-muted-foreground">
                            Shallow clone keeps the history small.
                        </p>
                        <Field>
                            <FieldLabel>Depth</FieldLabel>
                            <Input defaultValue="1" />
                        </Field>
                    </div>
                </CollapsiblePanel>
            </Collapsible>
        </Demo>
    );
}

function ScrollAreaDemo() {
    return (
        <Demo title="Scroll area">
            <ScrollArea scrollFade className="h-40 rounded-lg border p-3">
                <div className="space-y-2 text-sm">
                    {Array.from({ length: 14 }, (_, index) => (
                        <p key={index}>
                            Line {index + 1}: the scrollbar only appears while
                            the pointer is over the region.
                        </p>
                    ))}
                </div>
            </ScrollArea>
        </Demo>
    );
}

function ResizableDemo() {
    return (
        <Demo title="Resizable">
            <ResizablePanelGroup className="h-40 overflow-hidden rounded-lg border">
                <ResizablePanel
                    id="demo-side"
                    defaultSize={160}
                    minSize={96}
                    maxSize={320}
                    className="p-3 text-sm"
                >
                    Sidebar panel
                </ResizablePanel>
                <ResizableHandle withHandle />
                <ResizablePanel className="p-3 text-sm">
                    Main panel
                </ResizablePanel>
            </ResizablePanelGroup>
        </Demo>
    );
}

function SidebarDemo() {
    return (
        <Demo title="Sidebar">
            <div className="h-64 overflow-hidden rounded-lg border">
                <SidebarProvider className="h-full">
                    <Sidebar collapsible="none">
                        <SidebarHeader>
                            <span className="px-2 text-sm font-semibold">
                                gitau
                            </span>
                        </SidebarHeader>
                        <SidebarSeparator className="mx-0 w-auto" />
                        <SidebarContent>
                            <SidebarGroup>
                                <SidebarGroupLabel>
                                    Navigation
                                </SidebarGroupLabel>
                                <SidebarMenu>
                                    <SidebarMenuItem>
                                        <SidebarMenuButton
                                            isActive
                                            variant="ghost"
                                            className="bg-foreground/10"
                                        >
                                            <Inbox />
                                            Inbox
                                        </SidebarMenuButton>
                                        <SidebarMenuBadge>3</SidebarMenuBadge>
                                    </SidebarMenuItem>
                                    <SidebarMenuItem>
                                        <SidebarMenuButton variant="ghost">
                                            <FolderGit2 />
                                            Repositories
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                    <SidebarMenuItem>
                                        <SidebarMenuButton variant="ghost">
                                            <Settings />
                                            Settings
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                </SidebarMenu>
                            </SidebarGroup>
                        </SidebarContent>
                        <SidebarFooter>
                            <SidebarMenu>
                                <SidebarMenuItem>
                                    <SidebarMenuButton variant="ghost">
                                        <User />
                                        Account
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            </SidebarMenu>
                        </SidebarFooter>
                    </Sidebar>
                </SidebarProvider>
            </div>
        </Demo>
    );
}

function AnimatedSizeDemo() {
    const [expanded, setExpanded] = useState(false);

    return (
        <Demo title="Animated size">
            <Button
                variant="outline"
                onClick={() => setExpanded((value) => !value)}
            >
                {expanded ? "Shorter" : "Longer"}
            </Button>
            <AnimatedSize
                className="rounded-lg border text-sm"
                innerClassName="px-3 py-1.5"
            >
                <span className="whitespace-nowrap">
                    {expanded ? "A much longer label for the swap" : "Short"}
                </span>
            </AnimatedSize>
        </Demo>
    );
}

function SwapDemo() {
    const [on, setOn] = useState(false);

    return (
        <Demo title="Swap">
            <Button variant="outline" onClick={() => setOn((value) => !value)}>
                Toggle state
            </Button>
            <Swap
                when={on}
                on={
                    <span className="flex items-center gap-2 text-sm text-success-foreground">
                        <CircleCheck className="size-4" />
                        Enabled
                    </span>
                }
                off={
                    <span className="flex items-center gap-2 text-sm text-muted-foreground">
                        <CircleAlert className="size-4" />
                        Disabled
                    </span>
                }
            />
        </Demo>
    );
}

function BlurCrossfadeDemo() {
    const [index, setIndex] = useState(0);
    const labels = [
        "Counting objects",
        "Receiving objects",
        "Resolving deltas",
    ];

    return (
        <Demo title="Blur crossfade">
            <Button
                variant="outline"
                onClick={() => setIndex((value) => (value + 1) % labels.length)}
            >
                Next phase
            </Button>
            <span className="text-sm font-medium">
                <BlurCrossfade valueKey={String(index)}>
                    {labels[index]}
                </BlurCrossfade>
            </span>
        </Demo>
    );
}

function ScrittoDemo() {
    const [count, setCount] = useState(0);

    return (
        <Demo title="Scritto">
            <Button
                variant="outline"
                onClick={() => setCount((value) => value + 1)}
            >
                Increment
            </Button>
            <span className="text-2xl font-semibold tabular-nums">
                <Scritto value={count} />
            </span>
        </Demo>
    );
}
