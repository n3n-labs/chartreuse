# Changelog

All notable changes to Chartreuse are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). Each release is tagged `vX.Y.Z` and has a GitHub Release with the same notes.

While the version is `0.x`, a minor release may change a chart's options or output; the notes say so under **Changed**.

## [Unreleased]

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

[Unreleased]: https://github.com/n3n-labs/chartreuse/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/n3n-labs/chartreuse/releases/tag/v0.1.0
