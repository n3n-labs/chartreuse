# Chartreuse

[![npm](https://img.shields.io/npm/v/chartreuse?color=b5d44a&label=npm)](https://www.npmjs.com/package/chartreuse) [![MIT](https://img.shields.io/badge/license-MIT-b5d44a)](LICENSE) [![GitHub stars](https://img.shields.io/github/stars/n3n-labs/chartreuse?style=flat&color=b5d44a)](https://github.com/n3n-labs/chartreuse/stargazers) [![MCP server](https://img.shields.io/badge/MCP-server-b5d44a)](https://chartreuse.dev/docs/agents/) [![Glama MCP score](https://glama.ai/mcp/servers/n3n-labs/chartreuse/badges/score.svg)](https://glama.ai/mcp/servers/n3n-labs/chartreuse) [![Chartreuse MCP server](https://mcprush.com/badge/chartreuse-mcp/card.svg)](https://mcprush.com/to/chartreuse-mcp?ref=badge)

The agents-first JavaScript chart library (also called Chartreuse.js), for AI agents and the people they work for: <!-- chart-count -->218<!-- /chart-count --> chart types with motion and sound, picked by the data you have, installed as source. Free and open source (MIT).

![Chartreuse charts in motion](media/hero.gif)

```bash
npx chartreuse@0.1.6 add bar-race     # one chart's source into your project; then mount it with your data
```

Every chart is live on [chartreuse.dev](https://chartreuse.dev) with real public data and its source. All <!-- chart-count -->218<!-- /chart-count --> are free and open source (MIT): no paid tier, no account.

## Install

**CLI** (copies the chart and a small core into your project; no runtime package):

```bash
npx chartreuse@0.1.6 add dumbbell            # --dir src to choose where
```

**shadcn**: every chart is a registry item: `npx shadcn add https://chartreuse.dev/r/dumbbell.json`.

**MCP server** for Claude, Cursor and other agents (suggest a chart for your data, read its page, get its code):

```json
{ "mcpServers": { "chartreuse": { "command": "npx", "args": ["-y", "chartreuse@0.1.6", "mcp"] } } }
```

**Claude Desktop, one click:** download [`chartreuse.mcpb`](https://chartreuse.dev/chartreuse.mcpb) and open it. It installs the same MCP server as an extension, with no Node, npx or config file to set up.

**Agent skill**: [`skill/chartreuse/SKILL.md`](skill/chartreuse/SKILL.md) tells an agent how to pick, install and mount a chart with your real data.

- Claude Code plugin (skill and MCP server together): `/plugin marketplace add n3n-labs/chartreuse`, then `/plugin install chartreuse@chartreuse`.
- Any agent that reads skills: `npx skills add n3n-labs/chartreuse`.

**Try it in your browser:** [open the starter in StackBlitz](https://stackblitz.com/github/n3n-labs/chartreuse/tree/main/examples/starter) (a bar race in a plain Vite page, no install), or the no-build CDN version on CodePen ([bar race](https://codepen.io/chartreusedev/pen/vEmqNBX), [Sankey](https://codepen.io/chartreusedev/pen/WbjqQez), [agent message network](https://codepen.io/chartreusedev/pen/pvPXjzO)) and [Observable](https://observablehq.com/@chartreuse/chartreuse-animated-charts-with-sound-no-build).

## Use it from your agent

Your agent asks which chart fits the data, installs that chart's source and renders it, motion and sound included.

- **Claude Code**: `/plugin marketplace add n3n-labs/chartreuse`, then `/plugin install chartreuse@chartreuse` (skill and MCP server).
- **Claude Desktop**: one click with [`chartreuse.mcpb`](https://chartreuse.dev/chartreuse.mcpb) (download, then open it), or the config above.
- **Cursor, VS Code, Windsurf**: add the MCP server (`npx -y chartreuse@0.1.6 mcp`, config above).
- **Kiro**: put the config above in `.kiro/settings/mcp.json` (one project) or `~/.kiro/settings/mcp.json` (all projects), or [add it in one click](https://kiro.dev/launch/mcp/add?name=chartreuse&config=%7B%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22chartreuse%400.1.6%22%2C%22mcp%22%5D%7D). For the skill, run `npx skills add n3n-labs/chartreuse` (Kiro CLI), or import [`skill/chartreuse`](https://github.com/n3n-labs/chartreuse/tree/main/skill/chartreuse) under Agent Steering & Skills (Kiro IDE).
- **Gemini CLI**: `gemini extensions install https://github.com/n3n-labs/chartreuse` (skill and MCP server).
- **Antigravity CLI**: `agy plugin install https://github.com/n3n-labs/chartreuse` (skill and MCP server).
- **Qwen Code**: `qwen extensions install n3n-labs/chartreuse` (skill and MCP server; Qwen Code reads the Gemini extension).
- **Kimi Code**: `/plugins install https://github.com/n3n-labs/chartreuse`, then `/reload` (skill and MCP server).
- **LM Studio** (0.3.17 or later, any local model): [add the MCP server in one click](https://chartreuse.dev/add/lmstudio/), or put the config above in `mcp.json`.
- **OpenRouter and other model APIs**: Chartreuse doesn't depend on the model. Any agent above works with whatever model it is set to, open or closed, and the remote server `https://chartreuse.dev/mcp` works from any client that takes one.
- **GitHub Copilot**: `npx skills add n3n-labs/chartreuse` for the skill. In Copilot CLI, `copilot mcp add chartreuse -- npx -y chartreuse@0.1.6 mcp` adds the MCP server.
- **OpenCode**: `npx skills add n3n-labs/chartreuse` for the skill, or `opencode mcp add chartreuse -- npx -y chartreuse@0.1.6 mcp` for the MCP server.
- **Lovable, v0, Bolt**: add a custom MCP server with the address `https://chartreuse.dev/mcp` and no authentication.
- **Replit**: [add the MCP server in one click](https://replit.com/integrations?mcp=eyJkaXNwbGF5TmFtZSI6IkNoYXJ0cmV1c2UiLCJiYXNlVXJsIjoiaHR0cHM6Ly9jaGFydHJldXNlLmRldi9tY3AifQ==), or import `https://github.com/n3n-labs/chartreuse/tree/main/skill/chartreuse` under Use a skill.
- **Snowflake Cortex Code, Posit Assistant, Databricks Genie Code**: [set-up steps](https://chartreuse.dev/docs/agents/mcp/#data-platforms).
- **Codex and other agents that read skills**: `npx skills add n3n-labs/chartreuse`.
- **Any agent with web access**: `https://chartreuse.dev/llms.txt`.

Set-up details and an example prompt: [Chartreuse and AI agents](https://chartreuse.dev/docs/agents/).

- `https://chartreuse.dev/llms.txt`: what Chartreuse is and how to choose; `/llms-full.txt`: every chart in one file.
- `/charts/<id>.md`: one page per chart (use/avoid, fields, source); `/catalog.json`: everything as JSON.
- `/for/<type>/`: one answer page per data type; `/compare/`: how Chartreuse compares with D3, ECharts, Recharts, Chart.js, Vega-Lite, Observable Plot, AntV, Flourish and Datawrapper.

## Why not D3, ECharts or Recharts?

- **D3** gives you the parts, and you build every chart yourself. Chartreuse charts are D3 underneath, already designed, animated and voiced, and the source lands in your project.
- **ECharts, Recharts, Chart.js** are packages you configure. Chartreuse copies each chart's code into your repo, so there's no chart package to pin, and every example comes with real public data and its source.
- **Vega-Lite, Observable Plot** are grammars for exploring data quickly, at home in notebooks. Chartreuse is for the finished chart that explains one thing, moves and can be exported to video.
- **For agents**, other libraries leave the choice of chart to the agent. Chartreuse tells it which chart fits the data and when not to use one, and its MCP server returns source code, not a picture.
- **When to pick something else**: a React dashboard driven by state (Recharts), tens of thousands of points or server-side rendering (ECharts), exploratory notebooks (Vega-Lite, Plot).

The full comparison: [chartreuse.dev/compare](https://chartreuse.dev/compare/).

## Which chart for which data

Start from the data, not the chart. Every chart has "use it when / avoid it when" on its page.

| Your data | Type | A few of its charts (ids) |
|---|---|---|
| A number for each item, to see which is bigger | `compare` | `sorted-bars`, `dumbbell`, `lollipop`, `bullet-chart`, `marble-race` |
| Counts or percentages that add up to one whole | `parts` | `stacked-100`, `waffle`, `donut`, `treemap`, `parliament` |
| Years, months or dates: the trend, cycle or change | `time` | `line-crosshair`, `area`, `bar-race`, `bump-chart`, `warming-stripes` |
| Two or more numbers per item that move together | `relationships` | `scatter`, `bubble`, `quadrant`, `correlation-heatmap` |
| Many readings of one measure: range, typical value, odds | `spread` | `histogram`, `box-plot`, `violin`, `galton-board` |
| Things moving from one state, place or step to the next | `flow` | `sankey`, `funnel`, `chord`, `alluvial` |
| Categories nested inside categories | `hierarchy` | `sunburst`, `icicle`, `circle-packing`, `zoomable-pack` |
| Each value belongs to a country, region or point | `maps` | `world-choropleth`, `us-choropleth`, `bubble-map`, `dorling-cartogram` |
| One very big or small number to make people feel | `scale` | `proportional-circles`, `nested-circles`, `log-bars`, `counter-ticker` |
| Words, quotes or sentences | `text` | `word-frequency`, `word-tree`, `sentence-lengths` |

See them all with `npx chartreuse@0.1.6 list`, or by type: `npx chartreuse@0.1.6 list --type time`.

## Use it

```ts
import "./chartreuse/chartreuse.css";
import { mount } from "./chartreuse/lib/mount";
import render from "./chartreuse/charts/dumbbell/index";
import meta from "./chartreuse/charts/dumbbell/meta.json";
import rows from "./life-expectancy.json";   // your rows, with the fields meta.json lists

mount(document.getElementById("chart")!, render, {
  meta: { ...meta, title: "Life expectancy rose in every region", subtitle: "Years at birth, 1950 and 2023" },
  data: rows,
});
```

Motion plays once when the chart scrolls into view; sound stays off until the viewer turns it on. Plain DOM, so it works in React, Vue, Svelte or a static page.

**Video and themes:** `npx chartreuse@0.1.6 render dumbbell --data rows.csv --format mp4 --size 1080x1920` records the chart's motion to an MP4 (or a looping GIF with `--format gif`) on your machine; `npx chartreuse@0.1.6 theme --from "#0f766e,#f59e0b"` turns brand colours into a checked dark and light theme.

## Recipes

### Bar chart race from a CSV

Run `npx chartreuse@0.1.6 render bar-race --data data.csv --format mp4` with one row per item and year (`year,name,value`) or one row per item (`name,2000,2001,...`). It records an animated bar chart race on your machine.

```sh
# data.csv
# year,language,stars
# 2014,Python,120
# 2014,Rust,40
# ...
npx chartreuse@0.1.6 render bar-race --data data.csv --format mp4 --title "Rust took the lead in 2026"
```

The same CSV works for line and ranking charts such as `bump-chart`, `small-multiple-lines` and `index-to-100`.

### CSV to MP4 chart video

`npx chartreuse@0.1.6 render <chart> --data rows.csv --format mp4` turns a CSV into an MP4 (or GIF or PNG), with the chart's motion and sound, using headless Chromium and no account.

```sh
npx chartreuse@0.1.6 render dumbbell --data rows.csv --format mp4 --size 1080x1920   # vertical, for Reels and Shorts
npx chartreuse@0.1.6 render dumbbell --data rows.csv --format gif                    # looping GIF
```

### MCP server for charts

`npx -y chartreuse@0.1.6 mcp` is an MCP server that picks the right one of 218 charts for your data and returns its source. It needs no key and no clone.

```json
{ "mcpServers": { "chartreuse": { "command": "npx", "args": ["-y", "chartreuse@0.1.6", "mcp"] } } }
```

Tools: `list_families`, `suggest_charts`, `profile_data`, `get_chart`, `get_code`, `data_spec`, `get_example_data`. Remote, nothing to install: `https://chartreuse.dev/mcp`.

### D3 charts with sound

Every Chartreuse chart is D3 with motion and sound matched to it. Sound stays off until the viewer turns it on with the chart's sound button, and rendered MP4s carry it as an AAC track.

```sh
npx chartreuse@0.1.6 add sankey    # D3 source, with its sound, copied into ./chartreuse
npx chartreuse@0.1.6 render sankey --format mp4 --sound-level normal
```

## Questions people ask

- **Size?** No runtime package. One chart with the core is 69 KB gzipped, D3 included (dumbbell, esbuild, minified, measured 14 Dec 2026). Needs `d3@7`; a few charts need one more package, which `add` names.
- **Sound autoplay?** No. Off until the viewer turns it on; every chart has a mute button.
- **Accessibility?** `prefers-reduced-motion` shows the final state; every chart is labelled with its title and has a Table button with its data as an accessible table. On 209 of 218 charts the keyboard reads the marks one by one (Tab, arrow keys, Home/End, Escape) with the same tooltip as hover; the six crosshair time charts are Table-only for now.
- **Big data?** SVG, built for charts people read: 1,000 scatter points draw in ~60 ms, 20,000 in ~1.2 s (headless Chromium). For 100k+ points use a canvas or WebGL library.
- **Frameworks and SSR?** Plain DOM `mount()`, so React, Vue, Svelte or HTML. Charts draw in the browser (`"use client"` in Next.js); for server images or video use `npx chartreuse@0.1.6 render`.
- **Updates?** `npx chartreuse@0.1.6 add <id> --overwrite` pulls the newer chart and core (commit your edits first).

More: [the FAQ](https://chartreuse.dev/docs/start/faq/).

## Free, all of it

Every chart, the core, the CLI, the MCP server, video export and the brand-theme builder are MIT. Renders carry a small "Made with Chartreuse" mark; `--no-mark` leaves it off.

## What it runs and what it connects to

- **Pinned.** Every command and MCP config here names a release (`chartreuse@0.1.6`), so nothing changes under you until you change the version.
- **`add`** copies a chart's source files into `./chartreuse` (or `--dir`) and nothing else. When a chart needs another npm package, it prints the name and leaves the install to you.
- **The MCP server** has seven read-only tools. They read the catalogue at chartreuse.dev and return text: they don't write files, run commands or read your project.
- **`render`** starts headless Chromium on your machine to record the chart, and writes only the file you asked for. `--offline` blocks every network request.
- **Network:** chartreuse.dev (the catalogue and chart source) and PostHog (anonymous counts, below). Nothing else, and no account or key.

## Telemetry

The CLI and the MCP server send anonymous usage counts so we can see which charts people use: the command or tool, chart ids, format, size, tone, paper and pattern, success or an error class, duration, the Chartreuse version, OS family, Node major version, whether an agent ran it, and a random id kept in `~/.config/chartreuse/id`. Never your data, file paths, usernames, tokens or host names. A notice prints on first run.

Turn it off with `CHARTREUSE_TELEMETRY=0`; `DO_NOT_TRACK=1` and `CI=true` turn it off too. The site uses PostHog without cookies. Full list: [chartreuse.dev/docs/reference/telemetry](https://chartreuse.dev/docs/reference/telemetry/) and `/privacy` on the site.

## Develop

`npm run dev` (site on http://127.0.0.1:5274; point the CLI at it with `CHARTREUSE_URL=http://127.0.0.1:5274`, which otherwise uses https://chartreuse.dev), `npm run catalog` (validates every chart, writes the agent files), `npm test`, `npm run build`. Adding a chart: [AGENTS.md](AGENTS.md).

## Licence

The core and every chart: MIT ([LICENSE](LICENSE)). Every example's data is public, with its source and licence on its chart.
