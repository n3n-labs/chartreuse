# Changelog

All notable changes to Chartreuse are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). Each release is tagged `vX.Y.Z` and has a GitHub Release with the same notes.

While the version is `0.x`, a minor release may change a chart's options or output; the notes say so under **Changed**.

## [Unreleased]

### Changed

- The site's raw HTML now keeps `chartreuse@0.1.6` as written: each page's body is wrapped in Cloudflare's `<!--email_off-->` markers (scripts/email-off.mjs, end of build), because Email Address Obfuscation was rewriting the pinned install line for agents and crawlers.
- Every install line is pinned to the live release (`npx chartreuse@0.1.6 ...`, `"chartreuse@0.1.6"` in MCP configs and plugin manifests, CDN links) in the README, docs, site, llms.txt, the registry, the skill and the plugins. Security reviews flagged the unpinned runtime. `scripts/pin-version.ts` keeps them in step with `scripts/published-version.json`, which moves only after `npm publish`. The README has a new "What it runs and what it connects to" section.
- Hermes plugin (`plugins/hermes`), for the catalog review: the MCP server and every CLI command in its skill are pinned to the release (`chartreuse@<version>`) and run with `CHARTREUSE_TELEMETRY=0`, and its skill no longer tells the agent to run install commands the CLI prints or to write files fetched from the registry. `npm run catalog` writes this copy from `skill/chartreuse`.
- Telemetry: events that fail to send (offline, a sandbox without network, a slow first connection) now wait in `~/.config/chartreuse/pending.json` and go with the next run, so a first run behind a flaky network still counts. At most 100 events, kept 7 days; nothing is kept while telemetry is off.

### Added

- Installs for open-model agents: Qwen Code (`qwen extensions install n3n-labs/chartreuse`, reads the Gemini extension), Kimi Code (new `kimi.plugin.json`: skill and MCP server), and LM Studio (one-click page at /add/lmstudio/, pinned by scripts/pin-version.ts). README and /docs/agents say Chartreuse works with any model, OpenRouter included.
- `render --data x.csv` now works for bar-race and other charts with a series per item (bump-chart, line charts): wide (`name,2000,2001,...`) or long (`year,name,value`) CSV. Missing values are drawn as 0, with a note.
- README recipes: bar chart race from a CSV, CSV to MP4 chart video, MCP server for charts, D3 charts with sound.
- Setup for GitHub Copilot, OpenCode, Lovable, Replit, v0 and Bolt in the README and docs, and for Snowflake Cortex Code, Posit Assistant and Databricks Genie Code in the docs.
- Anonymous usage counts recognise GitHub Copilot and OpenCode as the agent running the CLI.

## [0.1.6] - 2026-12-23

### Added

- Telemetry stays off on a machine with a `~/.config/chartreuse/internal` file, for maintainers who don't want to set `CHARTREUSE_INTERNAL=1` in every shell.

### Changed

- Rendered videos keep their sound: Play steps, the closing chime (marble-race's finish) and the automatic sounds play in `chartreuse render`, paced at about 3 a second, and marks that pop in get a soft pop. The site's sound rules are unchanged.
- bubble-pit: the line under the total takes optional `noun` and `scope` data fields, so any data reads right; flat bubbles with no border; its drag hint is left out of videos and images.
- unit-dots: a `views` hint's cuts and labels apply to fields the example doesn't have; a thousand or more dots shrink to fit the frame; no dot borders.
- `npx chartreuse render <id>` adds the chart first when it isn't in the project yet (it used to stop with "Add it first"). Render before add was the most common first-run failure.

## [0.1.5] - 2026-12-22

### Added

- `chartreuse/langchain`: the seven tools as LangChain.js tools, with the same names as over MCP, for `createAgent`, LangGraph's `ToolNode` or `bindTools`: `createAgent({ model, tools: chartreuseTools() })`. `@langchain/core` is an optional peer dependency. Recipe: https://chartreuse.dev/docs/agents/recipes/langchain-js/
- `npx chartreuse add` prints the one-time "A star helps" line after the first chart it adds (it used to wait for the first render).
- `chartreuse.mcpb`: the MCP server as a one-click Claude Desktop extension, at https://chartreuse.dev/chartreuse.mcpb.

### Fixed

- pile-up: the total's place ("worldwide") comes from an optional `scope` field in the data, not a fixed word.
- calendar-quilt: legend labels no longer run together once the scale reaches 3 digits.

## [0.1.4] - 2026-12-18

### Added

- `chartreuse/ai-sdk`: the seven tools as Vercel AI SDK tools, no server to start: `generateText({ tools: chartreuseTools(), ... })`. `ai` is an optional peer dependency.
- `CHARTREUSE_REF` tags anonymous usage counts with where you set Chartreuse up (the docs recipes set it), kept apart from `via`.
- Every ready-made theme's fonts ship with the CLI (Archivo, Playfair Display, IBM Plex, Source Serif 4, DM Mono, Space Mono), so `render --offline` looks the same with any theme.

### Fixed

- Callout arrows draw once, after the marks hold still; no stray dot before the draw; a note keeps off big bars.
- `--unit %` with `--format decimal` prints "79.2%".
- A render with a callout caption under the drawing fits its frame instead of falling back to a full-width drawing that runs off the bottom (waffle at 1080x1350).
- waffle: on tall renders the key goes to two columns of one line, so nothing overlaps.
- `render --help` links to live docs pages instead of files that aren't in the package.

## [0.1.3] - 2026-12-17

### Added

- Every chart ships as a browser module in `dist-web/` (`https://cdn.jsdelivr.net/npm/chartreuse/dist-web/<id>.js`), for pages with no build step: CodePen, Observable, chat artifacts. See the no-build guide.

### Fixed

- `render` with `--data` leaves off the example's callouts and title underline.
- waffle: a key's name and value line no longer overlap at render sizes; the value line is left off when it only repeats the count.
- sorted-bars: many rows on a tall render (19 at 1080x1350) keep names beside the bars, so nothing collides.

## [0.1.2] - 2026-12-16

### Changed

- `chartreuse render` MP4s are loud enough to hear on a phone by default (`--sound-level normal`, about -18 LUFS). `--sound-level ambient` keeps the old quiet track that sits under a voice-over.
- With `--data`, a render no longer keeps the example's title, field descriptions or word units (like "kg"); a note says what was left off and how to set yours.

### Added

- `--label` and `--unit` take your own series keys; `--cover` puts the settled chart on frame 0 so feeds pick the whole chart as the cover.
- `render` finds a browser already on the machine (`CHROME`, `CHROME_PATH`, Chrome, Chromium, Edge) and ships the site's fonts, so a first render looks right offline.
- After your first render, one line says where to star the repo (shown once; `CHARTREUSE_NO_STAR=1` turns it off).

### Added

- Ranked table has a Leaderboard view with animated arrivals, group colours, pending results and sound cues. Use `--hint view=leaderboard` and `--hint featured=Name` to animate a named row.
- The homepage lets you try four live examples, copy the selected chart’s install command or agent prompt, and find charts for your data in Studio.

## [0.1.1] - 2026-12-11

### Fixed

- `chartreuse render` now checks up front for what a chart needs (d3 and any other package it imports, esbuild, playwright-core, ffmpeg) for every format, and prints one line with the fix (`dumbbell needs d3: npm i d3`) instead of a raw `ERR_MODULE_NOT_FOUND` stack trace. A PNG from a CSV no longer needs d3 inside Chartreuse's own folder: it is found in your project.
- `chartreuse render` finds charts that `add --dir src` installed: it looks in `--dir` (if given), then `./chartreuse`, then `./src/chartreuse`, says which folder it used, and lists the ones it searched when none has the chart.

## [0.1.0] - not yet released

The first public release.

### Added

- 214 chart types with motion and sound, grouped by the data you have (values per item, shares of a total, values over time, relationships, spread, flow, hierarchy, maps, scale, text). Every chart is live on chartreuse.dev with real public data and its source; the task graph and cluster map use labelled sample data, since no public dataset publishes agent plans or request embeddings yet.
- Charts for AI agents and multi-agent systems, defined by data type so they fit any data of that shape: task graph (dependency graph with the critical path lit), run strips (many runs of steps side by side), context-window budget (what fills the context call by call), cluster map (labelled clusters from an embedding) and signal flow (a process map as threads with glowing orbs).
- `npx chartreuse add <id>`: copies a chart and a small core into your project as source; `list`, `render` to PNG, GIF or MP4 with a colour key for multi-series charts.
- A shadcn registry item for every chart (`https://chartreuse.dev/r/<id>.json`).
- An MCP server (`npx -y chartreuse mcp`) that suggests a chart for your data, reads its page and returns its code.
- An agent skill and a Claude Code plugin, `llms.txt` and a machine-readable catalogue.
- Docs at chartreuse.dev/docs.

All charts are free and open source under the MIT license.

[Unreleased]: https://github.com/n3n-labs/chartreuse/compare/v0.1.6...HEAD
[0.1.6]: https://github.com/n3n-labs/chartreuse/releases/tag/v0.1.6
[0.1.5]: https://github.com/n3n-labs/chartreuse/releases/tag/v0.1.5
[0.1.4]: https://github.com/n3n-labs/chartreuse/releases/tag/v0.1.4
[0.1.0]: https://github.com/n3n-labs/chartreuse/releases/tag/v0.1.0
