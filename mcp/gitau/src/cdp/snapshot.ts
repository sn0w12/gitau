import type { Cdp } from "./client.ts";

const INTERACTIVE_ROLES = new Set([
    "button",
    "link",
    "textbox",
    "searchbox",
    "combobox",
    "checkbox",
    "radio",
    "switch",
    "slider",
    "tab",
    "menuitem",
    "menuitemcheckbox",
    "menuitemradio",
    "option",
    "spinbutton",
    "treeitem",
    "listbox",
]);

const TEXT_ROLES = new Set([
    "heading",
    "StaticText",
    "alert",
    "status",
    "dialog",
    "img",
]);

interface AxValue {
    value?: unknown;
}

interface AxProperty {
    name: string;
    value?: AxValue;
}

interface AxNode {
    nodeId: string;
    ignored?: boolean;
    role?: AxValue;
    name?: AxValue;
    value?: AxValue;
    backendDOMNodeId?: number;
    childIds?: string[];
    properties?: AxProperty[];
}

export interface SnapshotRef {
    ref: string;
    role: string;
    name: string;
    backendNodeId: number;
}

export interface SnapshotOptions {
    interactive?: boolean;
    maxItems?: number;
    find?: string;
}

export interface SnapshotResult {
    text: string;
    refs: SnapshotRef[];
}

function formatNode(
    role: string,
    name: string,
    ref: string | null,
    node: AxNode
): string {
    const parts: string[] = [];
    if (name) parts.push(JSON.stringify(name));
    if (ref) parts.push(`[ref=${ref}]`);
    const value = node.value?.value;
    if (
        value !== undefined &&
        value !== null &&
        String(value).trim() !== "" &&
        role !== "StaticText"
    ) {
        parts.push(`value=${JSON.stringify(String(value))}`);
    }
    for (const property of node.properties ?? []) {
        if (
            ![
                "selected",
                "checked",
                "expanded",
                "disabled",
                "focused",
            ].includes(property.name)
        ) {
            continue;
        }
        const propertyValue = property.value?.value;
        if (propertyValue === true || propertyValue === "true") {
            parts.push(property.name);
        }
    }
    return `- ${role}${parts.length ? ` ${parts.join(" ")}` : ""}`;
}

export async function takeSnapshot(
    cdp: Cdp,
    options: SnapshotOptions = {}
): Promise<SnapshotResult> {
    const interactive = options.interactive ?? false;
    const maxItems = Math.max(1, Math.min(options.maxItems ?? 200, 1000));
    const find = options.find?.toLowerCase();
    const buildLimit = find ? Math.max(maxItems, 1000) : maxItems;

    await cdp.send("Accessibility.enable");
    const { nodes } = await cdp.send<{ nodes: AxNode[] }>(
        "Accessibility.getFullAXTree"
    );
    const byId = new Map(nodes.map((node) => [node.nodeId, node]));
    const root =
        nodes.find((node) => node.role?.value === "RootWebArea") ??
        nodes.find((node) => !node.ignored) ??
        nodes[0];
    if (!root) return { text: "(empty page)", refs: [] };

    const lines: string[] = [];
    const refs: SnapshotRef[] = [];
    let lineCount = 0;
    let nextRef = 1;

    const visit = (
        node: AxNode | undefined,
        depth: number,
        parentRole: string
    ): void => {
        if (!node || lineCount >= buildLimit) return;
        const children = (node.childIds ?? [])
            .map((id) => byId.get(id))
            .filter((child): child is AxNode => Boolean(child));

        if (node.ignored) {
            for (const child of children) visit(child, depth, parentRole);
            return;
        }

        const role = String(node.role?.value ?? "");
        const name = String(node.name?.value ?? "")
            .replace(/\s+/g, " ")
            .trim();
        const canReference =
            INTERACTIVE_ROLES.has(role) && node.backendDOMNodeId !== undefined;

        let lineDepth = depth;
        if (canReference) {
            const ref = `e${nextRef++}`;
            refs.push({
                ref,
                role,
                name,
                backendNodeId: node.backendDOMNodeId as number,
            });
            lines.push(
                `${"  ".repeat(depth)}${formatNode(role, name, ref, node)}`
            );
            lineCount += 1;
            lineDepth = depth + 1;
        } else if (
            !interactive &&
            TEXT_ROLES.has(role) &&
            name &&
            !(
                role === "StaticText" &&
                ["button", "link", "option", "tab"].includes(parentRole)
            )
        ) {
            lines.push(
                `${"  ".repeat(depth)}${formatNode(role, name, null, node)}`
            );
            lineCount += 1;
            lineDepth = depth + 1;
        }

        if (lineCount >= buildLimit) return;
        for (const child of children) visit(child, lineDepth, role);
    };

    visit(root, 0, "");

    let text = lines.join("\n");
    if (find) {
        const match = lines.findIndex((line) =>
            line.toLowerCase().includes(find)
        );
        text =
            match < 0
                ? `No snapshot lines match ${JSON.stringify(options.find)}.`
                : lines.slice(Math.max(0, match - 3), match + 4).join("\n");
    }
    if (lineCount >= buildLimit) {
        text += `\n... truncated at ${buildLimit} lines; raise maxItems${
            find ? "" : " or use find"
        }.`;
    }
    return { text, refs };
}
