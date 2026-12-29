---
title: Use a chart with no build step
description: Load any Chartreuse chart from a CDN in a plain HTML page, a Claude artifact, CodePen or a notebook, with no npm install and no bundler.
head:
  - tag: title
    content: "Use a chart with no build step (CDN, plain HTML, AI chat artifacts) | Chartreuse docs"
---

Every chart is also published as a ready-to-run browser module in the npm package (`dist-web/`), so any CDN that mirrors npm can serve it. One `<script type="module">` is enough: no install, no bundler.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/chartreuse@0.1.6/dist-web/chartreuse.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/chartreuse@0.1.6/dist-web/themes/iroshizuku.css">
<div id="chart" style="max-width: 760px"></div>
<script type="module">
  import { mount, render } from "https://cdn.jsdelivr.net/npm/chartreuse@0.1.6/dist-web/bar-race.js";
  const site = "https://chartreuse.dev/charts/bar-race";
  const [meta, data] = await Promise.all([fetch(`${site}.json`).then((r) => r.json()), fetch(`${site}.data.json`).then((r) => r.json())]);
  mount(document.getElementById("chart"), render, { meta, data });
</script>
```

- Swap `bar-race` for any chart id from the [catalogue](/docs/reference/charts/). Each file loads only that chart and the shared core (D3 included).
- Use your own rows instead of the example: shape them like the chart's `.data.json` and pass them as `data`. [Use your own data](/docs/guides/your-data/) has the fields.
- Pin a version in production: `chartreuse@0.1.2/dist-web/...`. The same paths work on unpkg (`https://unpkg.com/chartreuse@0.1.6/dist-web/...`).

## In an AI chat (Claude, ChatGPT)

Chat assistants that build HTML previews (Claude artifacts, ChatGPT canvas) can use the snippet above when their sandbox allows scripts from the CDN. Ask:

> Make an HTML page that shows my data as a Chartreuse bar chart race. Load it from `https://cdn.jsdelivr.net/npm/chartreuse@0.1.6/dist-web/bar-race.js` (see https://chartreuse.dev/docs/guides/no-build/), and pass my rows inline as `data`.

If the preview blocks the CDN, paste the same page into a file and open it in your browser, or record it to MP4 with [`npx chartreuse@0.1.6 render`](/docs/guides/chart-to-mp4/).

## When to use the CLI instead

For an app you maintain, `npx chartreuse@0.1.6 add <id>` copies the chart's source into your project, so you can read and change it. The CDN build is for pages with no build step.
