---
title: Develop locally
description: Run the Chartreuse site, CLI, MCP server and these docs from a clone of the repository.
---

```bash
git clone https://github.com/n3n-labs/chartreuse
cd chartreuse
npm install
npm run dev            # the site on 127.0.0.1, port 5274
```

## Scripts

| Script | |
|---|---|
| `npm run dev` | The site, with hot reload |
| `npm run catalog` | Validates every chart and writes the agent files (`llms.txt`, `catalog.json`, `/charts/<id>.md`) |
| `npm run check` | Type check |
| `npm test` | Tests |
| `npm run grade -- <id>` | Renders and checks one chart |
| `npm run build` | The site, static pages, registry, these docs and the npm package |
| `npm run mcp` | The MCP server from source |
| `npm run docs:dev` | These docs on http://127.0.0.1:5275/docs |

## Point the CLI at your local site

The CLI reads charts from chartreuse.dev. To test against your local copy:

```bash
PORT=5274   # npm run dev's port
CHARTREUSE_URL=http://127.0.0.1:$PORT node cli/chartreuse.mjs add dumbbell --dir /tmp/try
```

## These docs

The docs are an [Astro Starlight](https://starlight.astro.build) site in `site-docs/`. Pages are Markdown in `site-docs/src/content/docs/`; the sidebar is in `site-docs/astro.config.mjs`. The [chart catalogue](/docs/reference/charts/) page is built from `public/catalog.json`, so it never goes stale.
