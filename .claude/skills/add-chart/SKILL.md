---
name: add-chart
description: Adds a new Chartreuse chart or changes an existing one, from choosing the data to a clean grade (`npm run grade -- <id>`). Use for any work in src/charts/: a new chart type, a redesign, a data refresh, or fixing how a chart draws.
---

# Add or change a chart

**What Neha expects:** a chart that draws its real example and any other data in the same shape, reads on a phone and in a video, and passes `npm run grade -- <id>` with no ✗. She judges the renders, so you look at every one before she does. When you change an existing chart, its example renders the same as before unless the change is the point.

A chart is one folder, `src/charts/<family>/<id>/`: `meta.json` (the contract, `ChartMeta` in `src/lib/types.ts`), `data.json` (the example, real and public), `index.ts` (`export default render`), `fetch.mjs` (how data.json was made), plus one fixture outside it, `qa/other-data/<id>.json`. Edit nothing else; a missing shared helper goes in your chart file, and a library change is its own task. Copy the style of `src/charts/compare/dumbbell` (plain) or `src/charts/compare/archipelago` (playful).

## Steps

1. **Pick the form and its family.** Search `public/catalog.json` (names, summaries, tags) for a chart that already does the job; if one does, change it instead. The family is the type of data shown (`FAMILIES` in `src/lib/types.ts`), never the style: an archipelago of populations is `compare`. Done when you can name the closest existing chart and say what yours does that it can't, and the id is new and kebab-case.

2. **Get the data.** Real public data with a clear licence: Our World in Data grapher CSVs (`https://ourworldindata.org/grapher/<slug>.csv?v=1&csvType=full&useColumnShortNames=true`, CC BY 4.0), World Bank, UN, Eurostat, NASA, NOAA, USGS, Wikipedia tables (CC BY-SA), Nobel Prize API, Gapminder, FiveThirtyEight, Project Gutenberg. Never Neha's or n3n's own data. Playful forms still encode a real dataset: the drawing can be invented, the numbers can't. Write `fetch.mjs` to fetch and shape it, keep `data.json` under 150 KB, and shape it the way anyone's data of this kind would look (rows of label, group, value; a list of links), not around the example's quirks. Done when every number in data.json is in the source and `meta.source` has title, publisher, https URL, licence and retrieved date.

3. **Write meta.json.** Every field documented with type and description; every number field with `unit` and `format`, and `sign`, `series` or `optional` where they apply; every word or setting that belongs to the example in `hints`, never in code. The options, with when to use each: [reference/meta.md](reference/meta.md). Copy: `title` states the finding in sentence case; `howToRead` is one sentence; `summary` starts "Use a … to/when …"; plain British English, no exclamation marks. Done when `npm run catalog` lists no problems for your chart.

4. **Draw it** in `index.ts` by the design rules below. Everything a chart shows comes from the data or `meta.hints`: groups, series, categories, periods, counts, labels and claims. Before you finish, read [reference/gotchas.md](reference/gotchas.md): each item there broke a real chart. Done when the example renders at 1080x1920, 1920x1080, 844x390 and 1080x1080 with exit 0 (`npm run grade -- <id>` does them).

5. **Add the other-data fixture**, `qa/other-data/<id>.json`: plausible data in the same shape with different names, a different number of groups, items or periods, and one of the example's groups missing. If it needs `--field` to say which key is which, add it to `FIELDS` in `qa/other-data.mjs`. Done when `npm test` passes (tests/other-data.test.ts runs every fixture through key matching and the --data checks).

6. **Grade and look.** Run `npm run grade -- <id>` and fix every ✗; a △ either gets fixed or a reason in your report. Then open every PNG in `qa/grades/<id>/` and check, one by one: each label readable, none overlapping or cut off; the legend matches what is drawn; the drawing fills its frame; the other-data renders read well on neutral words and show none of the example's; edge cases show a clear state. For the phone verdict and video formats (`mobile`, `mobileNote`, `mobileChecked`, `ratios`, `bestRatio`), run the mobile audit and ratio shots in [docs/mobile.md](../../../docs/mobile.md). Done when the grade has no ✗ and you have looked at every render.

7. **Finish.** `npx tsc --noEmit` and `npm test` pass. Commit your chart folder and fixture by file name (never `git add -A`). Tell Neha in short numbered points: what the chart shows and its source, the grade (✗ 0, △ with reasons), the render paths to look at, and anything you could not check.

## Design rules

- **Colours:** `ctx.ink(0..5)` only, in that order; never more than six categories (fold the rest into "Other" in `ctx.rest`, or one ink with shades). `ctx.rest` for marks that aren't highlighted. No hex colours. Text uses the SVG classes `lab` (labels), `v` (values, mono), `big` (display numbers); set sizes with `.style("font-size", …)`.
- **Size:** a viewBox about 600 wide (`ctx.svg(600, H)`), readable at 375 px wide, text never under 11 px on a phone. Fill `ctx.height` when it is set (portrait renders): the drawing takes the frame, not its top half. Below 520 px wide (`ctx.width < 520`) draw a phone layout. Labels never overlap: stagger, wrap or clip.
- **Interaction:** every mark is readable through `bind()` (hover and tap set the tooltip, the detail strip and a sound). Register `ctx.play(steps, onStep, labels)` only when the story unfolds over time or in stages; never for a tour of items hover already reads ([docs/steps.md](../../../docs/steps.md)). A chart the reader can drag, slide, sort, filter, zoom, regroup, expand, scroll, roll or guess lists it in `meta.interactive` and keeps those controls inside its drawing.
- **Motion is subtle:** draw the final state first (the page is complete at rest), then animate once in `ctx.onEnter(...)` with `dur(ctx, ms)` so reduced motion gets none. No looping motion except quiet ambient effects, stopped in the cleanup. Return a cleanup whenever you start timers, frames or simulations.
- **Sound:** call a role (`ctx.sound.appear/highlight(i)/step/land(intensity)/reveal/done`, or `play(values)`); one sound per meaningful event, never per frame; physics impacts call `land(speed 0..1, { x })` from a collision event.
- **Units come from the data:** print numbers with `num(ctx, field)`, size scales with `domainFor(ctx, values, field)` (`src/lib/kit.ts`); never type the example's unit, a fixed maximum or the example's topic into `index.ts`. `npm run qa:units -- <id>` checks it with rescaled data.
- **Video:** `chartreuse render` steps the chart's motion and Play steps into an MP4 and can't click, drag or type, so the resting state and the Play steps carry the story. Callouts and underlines go in `meta.annotations` ([docs/addons.md](../../../docs/addons.md)).
