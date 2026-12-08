---
title: Add a chart
description: How a new chart goes from real public data to a clean grade, and the design rules every chart meets.
---

A chart is one folder, `src/charts/<family>/<id>/`:

| File | |
|---|---|
| `meta.json` | The contract: fields, hints, use/avoid, motion, sound, source ([reference](/docs/reference/meta/)) |
| `data.json` | The example: real public data, under 150 KB |
| `index.ts` | `export default render` |
| `fetch.mjs` | How `data.json` was made from the source |

plus a fixture outside it, `qa/other-data/<id>.json`: plausible data in the same shape with different names and sizes, so the chart is tested on data that isn't its example.

The full steps, with every check, are in [`AGENTS.md`](https://github.com/n3n-labs/chartreuse/blob/main/AGENTS.md) and the [`add-chart` skill](https://github.com/n3n-labs/chartreuse/blob/main/.claude/skills/add-chart/SKILL.md), which Claude Code loads by itself in this repo.

## Steps

1. **Pick the form and its family.** Search `public/catalog.json` for a chart that already does the job; if one does, improve it instead. The family is the type of data shown, never the style.
2. **Get the data.** Real public data with a clear licence: Our World in Data, World Bank, UN, Eurostat, NASA, NOAA, Wikipedia tables and similar. Playful forms still encode a real dataset.
3. **Write `meta.json`.** Every field with type and description; every number with `unit` and `format`; every word that belongs to the example in `hints`, never in code. `npm run catalog` checks it.
4. **Draw it** in `index.ts`, by the design rules below.
5. **Add the other-data fixture.**
6. **Grade it.** `npm run grade -- <id>` renders it at four sizes, with its example and the fixture, and checks each. Fix every ✗, then look at every image in `qa/grades/<id>/`.
7. **Finish.** `npm run check` and `npm test` pass.

## Design rules

- **Colours:** `ctx.ink(0..5)` only, never more than six categories, `ctx.rest` for marks that aren't highlighted. No hex colours.
- **Size:** a viewBox about 600 wide, readable at 375 px, a phone layout below 520 px. Labels never overlap.
- **Interaction:** every mark readable through `bind()`. Play steps only when the story unfolds over time or in stages.
- **Motion:** draw the final state first, then animate once on enter. Reduced motion gets none.
- **Sound:** one sound per meaningful event, never per frame.
- **Units come from the data:** never type the example's unit, maximum or topic into `index.ts`.
