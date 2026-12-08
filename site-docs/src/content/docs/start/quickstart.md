---
title: Quickstart
description: Add a Chartreuse chart to your project and draw it with your own rows.
---

You need Node 18.17 or later and a project that bundles TypeScript and JSON imports (Vite, Next.js, Astro, SvelteKit and most others do).

## 1. Add a chart

```bash
npx chartreuse add dumbbell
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

## 2. Draw it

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
  meta: { ...meta, title: "Life expectancy rose in every region", subtitle: "Years at birth, 1950 and 2023" },
  data: myRows,
  source: "Source: UN World Population Prospects 2024",
});
```

`mount` returns a cleanup function. Call it when the element goes away (for example in a React effect's cleanup).

[Use your own data](/docs/guides/your-data/) covers field names, units and hints in detail.

## Other ways to install

- **shadcn**: every chart is a registry item. `npx shadcn add https://chartreuse.dev/r/dumbbell.json`
- **From an agent**: the [MCP server](/docs/agents/mcp/)'s `get_code` returns the same files.

## Next

- [Pick a chart](/docs/start/pick-a-chart/) for your data.
- [Record it as a video](/docs/guides/video/).
- [Theme it](/docs/guides/themes/) in your brand colours.
