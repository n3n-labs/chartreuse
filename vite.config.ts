import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { chartCount } from "./scripts/chart-count.ts";
// /docs is a separate Astro Starlight site (site-docs/). In dev, run `npm run docs:dev` too and the site proxies /docs to it,
// so the nav's Docs link works on http://127.0.0.1:5274/docs/. In production both are static files in dist/.
// index.html says {{CHART_COUNT}}, never the number (scripts/chart-count.ts)
const countInHtml = { name: "chart-count", transformIndexHtml: (html: string) => html.replaceAll("{{CHART_COUNT}}", String(chartCount())) };
// json.stringify: the 215 charts' meta.json ship in the main bundle as JSON.parse("...") strings, which browsers parse much
// faster than the same data as object literals (less main-thread time on phones)
// The app's script downloads at low priority, after the CSS: the static page (scripts/pages.ts) paints first and the app takes
// over when it arrives (mobile first paint; Vite drops attributes from the source tag, so it is added to the built one)
const lowPriorityApp = { name: "app-low-priority", apply: "build" as const, transformIndexHtml: { order: "post" as const, handler: (html: string) => html.replace(/<script type="module" crossorigin src="(\/assets\/index-[^"]+\.js)"><\/script>/, '<script type="module" crossorigin fetchpriority="low" src="$1"></script>') } };
export default defineConfig({ json: { stringify: true }, plugins: [react(), countInHtml, lowPriorityApp], server: { host: "127.0.0.1", proxy: { "/docs": { target: "http://127.0.0.1:5275", ws: true } } } });
