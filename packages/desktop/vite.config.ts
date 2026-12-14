import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import viteReact, { reactCompilerPreset } from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

// react-scan must evaluate before React to hook the DevTools global, and
// prepending it here instead of in main.tsx keeps the import sorter from
// moving it below React.
function reactScan(): Plugin {
    let production = false;
    return {
        name: "gitau:react-scan",
        apply: (_config, { command, mode }) =>
            process.env.GITAU_SCREENSHOTS !== "1" &&
            (command === "serve" || mode === "react-scan"),
        configResolved(config) {
            production = config.command === "build";
        },
        transform(code, id) {
            if (process.env.VITEST) return;
            const path = id.split("?")[0].replace(/\\/g, "/");
            if (!path.endsWith("/src/main.tsx")) return;
            // react-scan skips itself when NODE_ENV is production unless this
            // flag is set, and Tauri's script-src CSP blocks its blob worker.
            const options = production
                ? "{ enabled: true, dangerouslyForceRunInProduction: true, useOffscreenCanvasWorker: false }"
                : "{ enabled: true }";
            return `import { scan, getReport, getOptions, setOptions, start, Store, ReactScanInternals } from "react-scan";
scan(${options});
globalThis.__GITAU_REACT_SCAN__ = {
    getOptions,
    setOptions,
    start,
    summary() {
        const current = getOptions();
        const options = current?.value ?? current ?? {};
        return {
            enabled: options.enabled,
            paused: Boolean(ReactScanInternals.instrumentation?.isPaused.value),
            showToolbar: options.showToolbar,
            trackUnnecessaryRenders: options.trackUnnecessaryRenders,
            log: options.log,
            showFPS: options.showFPS,
            animationSpeed: options.animationSpeed,
        };
    },
    focus(selector = "body") {
        const element = document.querySelector(selector);
        if (!element) {
            throw new Error(
                \`No element matches \${selector}\`
            );
        }
        const key = Object.keys(element).find((name) =>
            name.startsWith("__reactFiber$")
        );
        let fiber = key ? element[key] : null;
        while (fiber) {
            const type = fiber.type;
            if (
                typeof type === "function" ||
                (type &&
                    typeof type === "object" &&
                    (type.render || type.displayName || type.name))
            ) {
                break;
            }
            fiber = fiber.return;
        }
        if (!fiber) {
            throw new Error("No composite React fiber found for this element");
        }
        Store.inspectState.value = {
            kind: "focused",
            focusedDomElement: element,
            fiber,
        };
        return {
            component:
                fiber.type?.displayName ?? fiber.type?.name ?? "unknown",
        };
    },
    clearReport() {
        Store.legacyReportData.clear();
        Store.reportData.clear();
    },
    report(limit = 40) {
        const normalize = (data) => ({
            count: data.count ?? 0,
            time: data.time ?? 0,
            renders: (data.renders ?? []).map((render) => ({
                phase: render.phase,
                componentName: render.componentName,
                time: render.time,
                count: render.count,
                unnecessary: render.unnecessary,
                didCommit: render.didCommit,
                changeCount: (render.changes ?? []).length,
                fps: render.fps,
            })),
        });
        const current = [...Store.reportData.values()].map((data) => ({
            name: data.displayName ?? "unknown",
            ...normalize(data),
        }));
        if (current.length > 0) {
            return current
                .sort((a, b) => b.time - a.time || b.count - a.count)
                .slice(0, limit);
        }
        const report = getReport();
        const entries =
            report instanceof Map
                ? [...report.entries()].map(([name, data]) => ({
                      name,
                      ...normalize(data),
                  }))
                : report
                  ? [{ name: report.displayName ?? "unknown", ...normalize(report) }]
                  : [];
        return entries
            .sort((a, b) => b.time - a.time || b.count - a.count)
            .slice(0, limit);
    },
};
${code}`;
        },
    };
}

const repoNodeModules = fileURLToPath(
    new URL("../../node_modules/", import.meta.url)
);

// The workspace hoists dependencies to the repo root while Vite's root is
// packages/desktop. The alias covers bundled URLs; the middleware covers the raw
// /node_modules/* requests index.html makes in dev.
function hoistedNodeModules(): Plugin {
    const prefix = "/node_modules/";
    const root = repoNodeModules.replaceAll("\\", "/").replace(/\/+$/, "");
    return {
        name: "gitau:hoisted-node-modules",
        configureServer(server) {
            server.middlewares.use((request, _response, next) => {
                const url = request.url ?? "";
                // Vite serves its optimized deps from this same path, but they
                // live under the Vite root's cache, not the hoisted one.
                if (
                    url.startsWith(prefix) &&
                    !url.startsWith(`${prefix}.vite/`)
                ) {
                    request.url = `/@fs/${root}/${url.slice(prefix.length)}`;
                }
                next();
            });
        },
    };
}

function buildCommit(): string {
    const sha = process.env.GITHUB_SHA;
    if (sha) return sha.slice(0, 7);
    try {
        return execFileSync("git", ["rev-parse", "--short=7", "HEAD"], {
            encoding: "utf8",
        }).trim();
    } catch {
        return "unknown";
    }
}

const config = defineConfig({
    define: {
        __BUILD_COMMIT__: JSON.stringify(buildCommit()),
        __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
    },
    resolve: {
        alias: [
            {
                find: "@",
                replacement: fileURLToPath(new URL("./src", import.meta.url)),
            },
            {
                find: /^\/node_modules\//,
                replacement: repoNodeModules,
            },
        ],
    },
    optimizeDeps: {
        exclude: ["@gitau/dnd"],
    },
    plugins: [
        tailwindcss(),
        babel({ presets: [reactCompilerPreset()] }),
        viteReact(),
        hoistedNodeModules(),
        reactScan(),
    ],
    server: {
        port: 3000,
        strictPort: true,
        watch: {
            ignored: ["**/target/**"],
        },
    },
    test: {
        include: ["tests/**/*.test.{ts,tsx}"],
        setupFiles: ["./tests/setup.ts"],
        // Node 25+ exposes its own Web Storage globals. Vitest's jsdom
        // environment only copies a browser global when the Node process does
        // not already define that name, so tests would get Node's
        // localStorage (undefined without --localstorage-file) instead of
        // jsdom's Storage.
        execArgv: ["--no-experimental-webstorage"],
        alias: {
            // The real package imports a stylesheet and defines custom
            // elements at module scope, which Vitest cannot load. Tests never
            // assert the animation, so swap in a plain-text stub.
            "@scritto/react": fileURLToPath(
                new URL("./tests/stubs/scritto-react.tsx", import.meta.url)
            ),
        },
    },
});

export default config;
