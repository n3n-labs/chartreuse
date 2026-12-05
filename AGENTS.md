# Chartreuse: rules for agents

Chartreuse is a chart library with motion and sound, for people and agents. 200 chart types, grouped by **data type** (`src/lib/types.ts` → `FAMILIES`). Every chart is live with **real public data** and its source. Each `meta.json` has `"tier": "free"` (MIT, in the public repo) or `"pro"` (licence key; never in the public repo or `public/`). Code ships as registry items (`npm run registry`), installed by `cli/chartreuse.mjs`; Pro items live in the private repo buyers get access to (`CHARTREUSE_PRO_REPO`); there is no server. Launch plan: `docs/launch.md`.

## Add or change a chart

Any work in `src/charts/` follows `.claude/skills/add-chart/SKILL.md` (Claude loads it as the `add-chart` skill; other agents read the file first). It holds the steps from data to a clean grade, the design rules, the `meta.json` options in `reference/meta.md` and the gotchas that broke real charts in `reference/gotchas.md`. A chart is done when `npm run grade -- <id>` shows no ✗ and you have looked at every render it writes to `qa/grades/<id>/`.
