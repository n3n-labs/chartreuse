# Changelog

All notable changes to Chartreuse are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). Each release is tagged `vX.Y.Z` and has a GitHub Release with the same notes.

While the version is `0.x`, a minor release may change a chart's options or output; the notes say so under **Changed**.

## [Unreleased]

## [0.1.0] - not yet released

The first public release.

### Added

- 202 chart types with motion and sound, grouped by the data you have (values per item, shares of a total, values over time, relationships, spread, flow, hierarchy, maps, scale, text). Every chart is live on chartreuse.dev with real public data and its source.
- `npx chartreuse add <id>`: copies a chart and a small core into your project as source; `list`, `render` to PNG, GIF or MP4 with a colour key for multi-series charts.
- A shadcn registry item for every chart (`https://chartreuse.dev/r/<id>.json`).
- An MCP server (`npx -y chartreuse mcp`) that suggests a chart for your data, reads its page and returns its code.
- An agent skill and a Claude Code plugin, `llms.txt` and a machine-readable catalogue.
- Docs at chartreuse.dev/docs.

All charts are free and open source under the MIT license.

[Unreleased]: https://github.com/n3n-labs/chartreuse/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/n3n-labs/chartreuse/releases/tag/v0.1.0
