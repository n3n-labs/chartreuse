---
title: Questions people ask
description: Straight answers on why another chart library, D3, ECharts, Vega-Lite and Recharts, licence, bundle size, sound, accessibility, big data, frameworks, SSR, telemetry and the agent tools.
head:
  - tag: title
    content: "Chartreuse FAQ: size, sound, accessibility, big data, SSR, licence | Chartreuse docs"
---

Short answers to the questions people ask first. Numbers on this page were measured, and each says how.

## Is this the Scala Chartreuse?

No. This Chartreuse (sometimes written Chartreuse.js) is a JavaScript and TypeScript chart library: `npm i chartreuse`, source at [github.com/n3n-labs/chartreuse](https://github.com/n3n-labs/chartreuse), site [chartreuse.dev](https://chartreuse.dev). [creativescala/chartreuse](https://github.com/creativescala/chartreuse) is a separate data-visualization library for Scala with the same name; the two are unrelated.

## Why another chart library?

Most libraries give you a chart *type* and leave the choice, the motion and the finish to you. Chartreuse starts from the data you have: name its type (compare, parts, time, flow…), and each chart says when to use it and when not to. Every chart is already designed, animated and voiced, ships with real public data and its source, and lands in your project as code you can read and change. An AI agent can do the same choosing through the MCP server or the skill.

If you want a standard dashboard chart that updates with app state, a mature library is probably the better pick. See [how it compares](https://chartreuse.dev/compare/).

## Why not D3?

Chartreuse charts *are* D3: each one is a D3 render function. D3 gives you the parts; Chartreuse gives you a finished chart built from them, which you can then edit like any D3 code. If you need a form nobody ships, write D3.

## Why not ECharts, Chart.js, Recharts, Vega-Lite or Observable Plot?

They are good, and better than Chartreuse at some things:

- **ECharts** and **Chart.js** draw to canvas and handle far more points; ECharts also renders on the server and has bindings for every framework.
- **Recharts** (and shadcn/ui charts, built on it) is the natural fit for React dashboards driven by props and state.
- **Vega-Lite** and **Observable Plot** are grammars: concise specs for exploring data, at home in notebooks.

Chartreuse is for when the chart is the point: a chart that explains one thing, moves, can make sound, can be exported to MP4, and that an agent can pick and install. The full table is on [chartreuse.dev/compare](https://chartreuse.dev/compare/).

## Is it really free? What's the licence?

Yes. The core, every chart, the CLI, the MCP server, video export and the theme builder are MIT. No paid tier, no account. Videos rendered with the CLI carry a small "Made with Chartreuse" mark; `--no-mark` removes it. Example data is public, and each chart cites its source and licence.

## How big is it?

There's no Chartreuse runtime package. `npx chartreuse@0.1.6 add <id>` copies the chart and a small core into your project, so your bundler only ships what you import.

Measured on 14 Dec 2026: the `dumbbell` chart with the core, bundled and minified with esbuild, is **69 KB gzipped** in total, of which about 40% is the parts of D3 it uses. The stylesheet is about 6 KB gzipped. Each further chart adds only its own code.

## What does it depend on?

D3 (`d3@7`) for every chart. A few charts need one more package (for example `matter-js` for physics charts, `topojson-client` for maps); `chartreuse add` prints the exact `npm i` line. The CLI itself has no runtime dependencies.

## Does it play sound by itself?

No. Sound is off until the viewer turns it on, and browsers would block it anyway. Each chart has its own mute button and the choice is remembered. Sound marks moments (a chart drawing, a hover); it never carries information alone. Details: [Charts with sound](/docs/guides/charts-with-sound/).

## What about reduced motion and accessibility?

- With `prefers-reduced-motion`, charts skip the entrance and show their final state.
- Every chart is labelled with its title. A chart whose marks can be reached by keyboard is a `role="group"` (described as a chart); the rest stay `role="img"`.
- **Keyboard:** on 209 of the 218 charts, Tab lands on one mark per chart, the arrow keys step mark by mark (Left and Right across the chart, Up and Down down it), Home and End jump to the first and last, Enter shows the mark again and Escape hides the tooltip. A focused mark glows softly in its own colour, shows the same tooltip and detail as hovering it, and carries a label such as "Brazil, 3.4 million tonnes". Measured on 14 Dec 2026 by tabbing into every chart page in headless Chromium; not yet checked with each screen reader.
- Not yet by keyboard: six time charts read with a moving crosshair (`area`, `stacked-area`, `streamgraph`, `horizon`, `spiral`, `brush-zoom`). Use their **Table** button.
- A **Table** button swaps any chart for its data as an accessible table.
- Colours come from themes checked for contrast in dark and light.

## How much data can it handle?

Almost every chart draws SVG, one element per mark, so it suits charts people read: tens to a few thousand marks. Measured on 14 Dec 2026 with the `scatter` chart in headless Chromium (reduced motion, no callouts): 1,000 points drew in about 60 ms, 5,000 in about 350 ms, 20,000 in about 1.2 s. For hundreds of thousands of points, use a canvas or WebGL library such as ECharts, deck.gl or regl-scatterplot.

## Does it work with React, Vue, Svelte, Next.js?

Yes. `mount(el, render, { meta, data })` works on any DOM element and returns a cleanup function. Examples for each: [React, Vue, Svelte and plain HTML](/docs/guides/frameworks/). The chart files are TypeScript; Vite, Next.js, esbuild and most current bundlers compile them with no setup.

## Server-side rendering?

Charts draw in the browser, after mount. In Next.js put the chart in a `"use client"` component; server-rendered HTML holds an empty box until it mounts. For a static image or video made on the server or in CI, use `npx chartreuse@0.1.6 render <id> --format png|gif|mp4`, which records the chart in a headless browser.

## Why copy source instead of a package?

So you own it: change any mark, colour or timing without forking a library, and nothing breaks when a package updates. To take a newer version later, run `npx chartreuse@0.1.6 add <id> --overwrite` (commit first, since it replaces your edits). Prefer shadcn? Every chart is also a registry item: `npx shadcn add https://chartreuse.dev/r/<id>.json`.

## What's the AI agent part?

Three ways for an agent to use it, all free:

- **MCP server**: `npx -y chartreuse@0.1.6 mcp`. Seven tools: `list_families`, `suggest_charts` (describe your data, get charts with reasons), `profile_data`, `get_chart`, `get_code`, `data_spec`, `get_example_data`. [Set-up](/docs/agents/mcp/).
- **Skill**: `npx skills add n3n-labs/chartreuse`, or the Claude Code plugin (`/plugin marketplace add n3n-labs/chartreuse`). [Skill](/docs/agents/skill/).
- **Plain files**: [llms.txt](https://chartreuse.dev/llms.txt), a Markdown page per chart and `catalog.json`.

How is this different from chart MCP servers that return an image? Chartreuse returns the chart's source and tells the agent which chart fits and which to avoid, so the result is code in your project, not a hosted picture.

## Does it collect data?

The CLI and MCP server send anonymous usage counts (command, chart ids, success or error class, versions, a random id), never your data, file paths or names. A notice prints on first run. Turn it off with `CHARTREUSE_TELEMETRY=0` or `DO_NOT_TRACK=1`; it's off in CI. Charts you install send nothing. The website uses PostHog without cookies. Full list: [Telemetry and privacy](/docs/reference/telemetry/).

## Who maintains it?

It's new (first release December 2026) and maintained by [Neha Nupoor](https://github.com/neha-nupoor), with a test suite that checks every chart. Issues and pull requests are welcome on [GitHub](https://github.com/n3n-labs/chartreuse).
