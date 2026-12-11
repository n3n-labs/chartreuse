// The one place the public site's address lives. Everything a user or agent runs (the CLI, the MCP server) and every
// build output (registry items, static pages, sitemap) defaults to it, so a published package never points at a dev server.
// Override with CHARTREUSE_URL (CLI, MCP: where to read from) or CHARTREUSE_SITE (builds: the address baked into dist/).
// Local development against `npm run dev`: CHARTREUSE_URL=http://127.0.0.1:5274.
export const DEFAULT_SITE = "https://chartreuse.dev";
export const siteFrom = (value) => String(value || DEFAULT_SITE).trim().replace(/\/+$/, "") || DEFAULT_SITE;
// The site the CLI reads charts, the registry and themes from.
export const SITE = siteFrom(process.env.CHARTREUSE_URL);
