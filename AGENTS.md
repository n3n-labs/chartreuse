# Chartreuse: rules for agents

Chartreuse is a chart library with motion and sound, for AI agents and people. <!-- chart-count -->215<!-- /chart-count --> chart types, grouped by **data type** (`src/lib/types.ts` → `FAMILIES`). Every chart is live with **real public data** and its source. Code ships as registry items (`npm run registry`), installed by `cli/chartreuse.mjs`; there is no server. The public site is https://chartreuse.dev (`cli/site.mjs`; set `CHARTREUSE_URL` / `CHARTREUSE_SITE` only for a local test). Launch plan: `docs/launch.md`.

In the private repo, before changing or running anything, read `context/README.md` (the public copy leaves `context/` out): it indexes the glossary, features, architecture, decision log and lessons.

All open source (Neha 2026-12-07): every chart is free and MIT, and each `meta.json` has `"tier": "free"`. There is no paid tier: no price, Buy, checkout, sponsor or payment wording anywhere in the code, the site, the CLI or the MCP server.

## Add or change a chart

Any work in `src/charts/` follows `.claude/skills/add-chart/SKILL.md` (Claude loads it as the `add-chart` skill; other agents read the file first). It holds the steps from data to a clean grade, the design rules, the `meta.json` options in `reference/meta.md` and the gotchas that broke real charts in `reference/gotchas.md`. A chart is done when `npm run grade -- <id>` shows no ✗ and you have looked at every render it writes to `qa/grades/<id>/`.
