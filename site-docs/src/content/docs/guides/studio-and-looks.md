---
title: The Studio and looks
description: Tweak a chart's type, frame, motion and theme in the browser, save it as a look, and render with it.
---

:::caution[Not on npm yet]
<!-- prelaunch: remove these notes once `chartreuse` is on npm and the repo is public -->
The `chartreuse` npm package and the GitHub repo aren't public yet, so `npx chartreuse studio`, `npx chartreuse render` and the other `npx chartreuse …` commands don't work today. What works now: install a chart's source from the registry at `https://chartreuse.dev/r/<id>.json` ([one command, no package](/docs/start/quickstart/#without-the-npm-package)).
:::

The [Studio](/studio) is a page on chartreuse.dev where you adjust how a chart is shown before you record it: theme, tone, paper, type sizes and weights, fonts, padding, which parts of the frame show, speed and sound. It never edits the chart's code.

```bash
npx chartreuse studio dumbbell          # prints the Studio link for that chart
npx chartreuse studio dumbbell --look look.json
```

There's no server: the look travels in the link.

## Looks

What you set in the Studio is a **look**: one JSON file. Every key is optional, so a look usually holds only what you changed.

```json
{
  "v": 1,
  "theme": "newsprint",
  "tone": "bold",
  "mode": "light",
  "text": { "title": 56, "labels": 1.2 },
  "frame": { "size": "1080x1350", "radius": 24 }
}
```

Use it in a video, or on a page:

```bash
npx chartreuse render dumbbell --look look.json --format mp4
```

```ts
mount(el, render, { meta, data, look });
```

The site, `mount()` and `chartreuse render` apply a look with the same code (`chartreuse/lib/look.ts`), so what you see in the Studio is what you get.

## Physics charts

Charts that use physics (marble race, bubble pit, gravity sort and others) take extra settings: `gravity`, `restitution` (bounciness), `friction`, `drag`, `size`, `count` and `seed`. The same seed gives the same video.

```bash
npx chartreuse render marble-race --physics gravity=2 --physics restitution=0.8 --physics seed=7
```

A chart reads only the keys its `meta.physics` lists. The MCP server's `get_chart` shows them.
