import { queryOptions } from "@tanstack/react-query";

import type { BackendClient } from "@/lib/backend/transport/client";
import { expectOk } from "@/lib/backend/transport/result";

import { fontKeys } from "./query-keys";

interface FontQueryDeps {
    backend: BackendClient;
}

/**
 * Installed font families. The backend serves a disk copy and refreshes it in
 * the background, so a short stale time lets a later visit pick up the refresh.
 */
export function systemFontsQuery(deps: FontQueryDeps) {
    return queryOptions({
        queryKey: fontKeys.system,
        queryFn: async () => expectOk(await deps.backend.fonts.list()),
        staleTime: 60_000,
        retry: false,
    });
}
