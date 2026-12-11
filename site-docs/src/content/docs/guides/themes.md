---
title: Themes and brand colours
description: Use a ready-made theme, or turn your brand colours into a checked dark and light theme.
---

:::caution[Not on npm yet]
<!-- prelaunch: remove these notes once `chartreuse` is on npm and the repo is public -->
The `chartreuse` npm package and the GitHub repo aren't public yet, so `npx chartreuse theme` and the other `npx chartreuse …` commands don't work today. What works now: install a chart's source from the registry at `https://chartreuse.dev/r/<id>.json` ([one command, no package](/docs/start/quickstart/#without-the-npm-package)).
:::

A theme is one CSS file that sets Chartreuse's tokens: the page and card colours, text colours, six chart inks and fonts. Every chart reads only these tokens, so one theme restyles every chart.

Each theme has **two tones**, Soft and Bold, each in **dark and light**. Backgrounds (papers) and patterns are separate and work with any theme.

## Ready-made themes

`iroshizuku` (the default), `ink`, `newsprint`, `mono`, `neon`, `nebula`, `sorbet` and `blueprint`. Try them on any chart in the [Studio](/studio).

```bash
npx chartreuse theme --preset newsprint --out src/chartreuse/themes/newsprint.css
npx chartreuse theme --list
```

Load it after `chartreuse.css`:

```ts
import "./chartreuse/chartreuse.css";
import "./chartreuse/themes/newsprint.css";
```

## Your brand colours

```bash
npx chartreuse theme --from "#0f766e,#f59e0b" --font "Inter" --name brand
```

The builder takes your colours and shifts them until they pass colour-blind and contrast checks in both dark and light, then prints the checks. It runs locally, with no server and no AI.

## Switching on the page

Set these on `<html>`:

| Attribute | Values | Without it |
|---|---|---|
| `data-theme` | `dark`, `light` | the viewer's system setting |
| `data-tone` | `soft`, `bold` | the theme's own tone |
| `data-paper` | `warm`, `cream`, `frost`, `steel` | the theme's own background |
| `data-pattern` | `none`, `page-dots`, `card-dots`, `graph` | `none` |

Papers and patterns need `chartreuse/themes/papers.css`, which comes with the core.

## In videos

```bash
npx chartreuse render dumbbell --theme brand.css --mode light --tone bold
```
