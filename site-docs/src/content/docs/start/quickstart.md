---
title: Quickstart
description: Add a Chartreuse chart to your project and draw it with your own rows.
---

You need Node 18.17 or later and a project that bundles TypeScript and JSON imports (Vite, Next.js, Astro, SvelteKit and most others do).

## 1. Add a chart

```bash
npx chartreuse@0.1.6 add dumbbell
```

This copies the chart and the core it needs into `./chartreuse/`. Use `--dir src` to put it somewhere else. If the command prints an `npm i ...` line, run it: some charts need a library such as `d3` or `matter-js`.

```text
chartreuse/
  chartreuse.css          styles and theme tokens
  lib/                    the core: mount, motion, sound, formatting
  charts/dumbbell/
    index.ts              the chart
    meta.json             its name, fields, use/avoid, motion and sound
    data.json             the real example data
```

### Without the npm package

If you can't run `npx` (a locked-down machine, a sandbox with no npm access), install from the registry directly: each `https://chartreuse.dev/r/<id>.json` lists a chart's files, and `/r/core.json` the core. This writes them into `./chartreuse/`, the same layout as above. Run it in the folder your code lives in (`src/` in a Vite app), so the imports in step 2 find it:

```bash
node --input-type=module -e '
const fs = await import("node:fs"), path = await import("node:path");
for (const id of ["core", ...process.argv.slice(1)]) {
  const r = await fetch(`https://chartreuse.dev/r/${id}.json`); if (!r.ok) throw new Error(`${id}: ${r.status}`);
  for (const f of (await r.json()).files) { fs.mkdirSync(path.dirname(f.target), { recursive: true }); fs.writeFileSync(f.target, f.content); }
  console.log("added", id);
}' dumbbell
npm i d3 && npm i -D @types/d3
```

Add more chart ids after `dumbbell`, and install any package an item lists under `dependencies` (most need only `d3`). `@types/d3` lets `tsc` check the chart code, so `npm run build` passes as well as `npm run dev`. `render` and the MCP server need the npm package; without it, record a video by mounting the chart in a page and capturing it with Playwright and ffmpeg.

## 2. Draw it

Put a `<div id="chart"></div>` in your page, then:

```ts
import "./chartreuse/chartreuse.css";
import { mount } from "./chartreuse/lib/mount";
import render from "./chartreuse/charts/dumbbell/index";
import meta from "./chartreuse/charts/dumbbell/meta.json";
import rows from "./chartreuse/charts/dumbbell/data.json"; // the example data, for now

mount(document.getElementById("chart")!, render, { meta, data: rows });
```

You should see the example chart with its title, its motion and its source line.

## 3. Use your own rows

Shape your rows like `data.json`, with the fields `meta.json` lists, then write a title that states the finding:

```ts
import myRows from "./life-expectancy.json";

mount(document.getElementById("chart")!, render, {
  meta: { ...meta, title: "Life expectancy rose in every region", howToRead: "Years at birth, 1950 and 2023" },
  data: myRows,
  source: "Source: UN World Population Prospects 2024",
  hints: { from: "1950", to: "2023" }, // optional: your words for the chart's labels (meta.hints keys)
});
```

Replace `title` and `howToRead` (the line under the title): they describe the example. The example's other words, `meta.hints` (phrases such as stacked-100's "was recycled"), are left out on your rows and the chart falls back to neutral wording; pass `hints` to set your own.

`mount` returns a cleanup function. Call it when the element goes away (for example in a React effect's cleanup).

[Use your own data](/docs/guides/your-data/) covers field names, units and hints in detail.

## Other ways to install

- **shadcn**: every chart is a registry item. `npx shadcn add https://chartreuse.dev/r/dumbbell.json`
- **From an agent**: the [MCP server](/docs/agents/mcp/)'s `get_code` returns the same files.

## Next

- [Pick a chart](/docs/start/pick-a-chart/) for your data.
- [Record it as a video](/docs/guides/video/).
- [Theme it](/docs/guides/themes/) in your brand colours.

Made a chart you like? A star helps: [github.com/n3n-labs/chartreuse](https://github.com/n3n-labs/chartreuse?utm_source=docs)
