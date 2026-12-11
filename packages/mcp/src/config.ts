import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../.."
);

export const defaultDataRoot = process.env.GITAU_MCP_ROOT
    ? path.resolve(process.env.GITAU_MCP_ROOT)
    : path.join(os.tmpdir(), "gitau-mcp");
