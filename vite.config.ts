import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// /docs is a separate Astro Starlight site (site-docs/). In dev, run `npm run docs:dev` too and the site proxies /docs to it,
// so the nav's Docs link works on http://127.0.0.1:5274/docs/. In production both are static files in dist/.
export default defineConfig({ plugins: [react()], server: { host: "127.0.0.1", proxy: { "/docs": { target: "http://127.0.0.1:5275", ws: true } } } });
