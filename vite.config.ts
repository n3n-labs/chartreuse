import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { readFile } from "node:fs/promises";

// Dev only: run the Pro licence Worker inside the dev server, reading dist-pro/ as its bucket, with test keys
// (CHARTREUSE_DEV_KEYS, default "dev-pro-key") instead of Polar. Production runs worker/handler.ts on Cloudflare.
function licenceApi(): Plugin {
  const kv = new Map<string, string>();
  return { name: "chartreuse-licence-api", configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith("/api/")) return next();
      const { handle } = await server.ssrLoadModule("/worker/handler.ts");
      const body = req.method === "POST" ? await new Promise<string>((ok) => { let s = ""; req.on("data", (c) => (s += c)); req.on("end", () => ok(s)); }) : undefined;
      const r: Response = await handle(new Request(`http://local${req.url}`, { method: req.method, headers: req.headers as Record<string, string>, body }), {
        PRO: { get: async (k: string) => { try { const t = await readFile(`dist-pro/${k}`, "utf8"); return { text: async () => t }; } catch { return null; } } },
        KV: { get: async (k: string) => kv.get(k) ?? null, put: async (k: string, v: string) => { kv.set(k, v); } },
        DEV_KEYS: process.env.CHARTREUSE_DEV_KEYS || "dev-pro-key" });
      res.statusCode = r.status; r.headers.forEach((v, k) => res.setHeader(k, v)); res.end(await r.text());
    });
  } };
}

export default defineConfig({ plugins: [react(), licenceApi()], server: { host: "127.0.0.1" } });
