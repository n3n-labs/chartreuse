# Chartreuse: rules for agents

Chartreuse is a chart library with motion and sound, for AI agents and people. <!-- chart-count -->215<!-- /chart-count --> chart types, grouped by **data type** (`src/lib/types.ts` → `FAMILIES`). Every chart is live with **real public data** and its source. Code ships as registry items (`npm run registry`), installed by `cli/chartreuse.mjs`; there is no server. The public site is https://chartreuse.dev (`cli/site.mjs`; set `CHARTREUSE_URL` / `CHARTREUSE_SITE` only for a local test). Launch plan: `docs/launch.md`.

In the private repo, before changing or running anything, read `context/README.md` (the public copy leaves `context/` out): it indexes the glossary, features, architecture, decision log and lessons.

All open source (Neha 2026-12-07): every chart is free and MIT, and each `meta.json` has `"tier": "free"`. There is no paid tier: no price, Buy, checkout, sponsor or payment wording anywhere in the code, the site, the CLI or the MCP server.

## Add or change a chart

Any work in `src/charts/` follows `.claude/skills/add-chart/SKILL.md` (Claude loads it as the `add-chart` skill; other agents read the file first). It holds the steps from data to a clean grade, the design rules, the `meta.json` options in `reference/meta.md` and the gotchas that broke real charts in `reference/gotchas.md`. A chart is done when `npm run grade -- <id>` shows no ✗ and you have looked at every render it writes to `qa/grades/<id>/`.

## Prevent memory leaks in chart playback

Follow [public PR #3](https://github.com/n3n-labs/chartreuse/pull/3) when changing playback, hover, animation, sound or redraws.

- Treat rebinding a mark as an update. Use `bind()` and replace namespaced D3 handlers. Keep only the latest formatter per node in a weak map. Enumerate marks from the current drawing. Never retain past selections, detached nodes or a callback per frame.
- Give each view one cleanup path. Run it before replacing the view and on unmount. Interrupt transitions on the root and its descendants. Cancel timers, frames and simulations, disconnect observers, remove external listeners and release any audio resources the view owns. Use the shared sound roles for cues. Tie cues to motion milestones so interrupted runs cannot play later.
- Remove the drawing from shared registries on teardown, including the theme watcher in `src/lib/lines.ts`. A reader can switch charts many times without changing themes. The homepage playback test checks that all 40 replaced drawings are collectable.
- Pause autoplay while hidden. Preserve an explicit pause when the tab returns. Run playback effects outside React state updaters.
- Run `node --experimental-strip-types --test tests/playback-marks.test.ts` and `node qa/playback.mjs <preview-url>` with Chromium. The ten-bar test must hold at 20 pointer-enter listeners after 1,000 updates. Also stress the changed chart through repeated replay, switching and unmounting. Check listener counts, detached nodes after garbage collection, mute, reduced motion and interrupted playback. Report what you measured and any checks you could not run.
