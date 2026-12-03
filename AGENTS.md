# Chartreuse: rules for agents

Chartreuse is a chart library with motion and sound, for people and agents. 200 chart types, grouped by **data type** (`src/lib/types.ts` → `FAMILIES`). Every chart is live with **real public data** and its source. Each `meta.json` has `"tier": "free"` (MIT, in the public repo) or `"pro"` (licence key; never in the public repo or `public/`). Code ships as registry items (`npm run registry`), installed by `cli/chartreuse.mjs`; Pro items live in the private repo buyers get access to (`CHARTREUSE_PRO_REPO`); there is no server. Launch plan: `docs/launch.md`.

## Add or change a chart

A chart is one folder, `src/charts/<family>/<id>/`, with three files and nothing else shared:

- `meta.json`: the contract in `src/lib/types.ts` (`ChartMeta`). Validated by `npm run catalog`, which fails with each problem listed.
- `data.json`: the example's data, small (under ~150 KB), in the shape `meta.fields` describes.
- `index.ts`: `export default render` (`ChartRender`). Draw into `ctx.el` with the helpers on `ctx` and `src/lib/kit.ts`. Return a cleanup when you start timers, animation frames or simulations.
- Optional `fetch.mjs`: the script that produced `data.json` from its source, so it can be refreshed.

Never edit files outside your chart folders: the registry finds folders by itself (`src/lib/registry.ts`). If a shared helper is missing, write it inside your chart file.

Reference charts to copy the style of: `src/charts/compare/dumbbell` (a plain form) and `src/charts/compare/archipelago` (a playful one). A chart belongs to the type of data it shows, never to its style: an archipelago of populations is `compare`.

## Data: real and public, always sourced

- Use public datasets with a clear licence: Our World in Data grapher CSVs (`https://ourworldindata.org/grapher/<slug>.csv?v=1&csvType=full&useColumnShortNames=true`, CC BY 4.0), World Bank API, UN, Eurostat, NASA, NOAA, USGS, Wikipedia tables (CC BY-SA), Nobel Prize API, Gapminder, FiveThirtyEight data, Project Gutenberg texts (public domain).
- `meta.source` names the dataset, the publisher, the https URL, the licence and the date retrieved. A number that is not in the source does not go in.
- Never use Neha's or n3n's own research data.
- Playful forms (imagined places, physics, generative art) still carry real data: the land, balls or patterns encode a real dataset. The drawing can be invented; the numbers can't.

## Design rules

- **Colours:** `ctx.ink(0..5)` only, in that order; never more than six categories (fold the rest into "Other", or use one ink with shades). `ctx.rest` for marks that aren't highlighted. No hex colours in charts. Text uses SVG classes: `lab` (labels), `v` (values, mono), `big` (display numbers). Set font sizes with `.style("font-size", …)`, never the `font-size` attribute.
- **Size:** a viewBox about 600 wide (`ctx.svg(600, H)`); readable at 375 px wide; labels never overlap (stagger, wrap, `clip()`).
- **Interaction:** every mark is readable through `bind()` (hover and tap set the tooltip, the detail strip and a sound). Register `ctx.play(steps, onStep, labels)` only when the story unfolds over time or in stages (years passing, a race, a build-up); never for a tour of items that hover already reads (`docs/steps.md`). A chart the reader can drag, slide, sort, filter, zoom, regroup, expand, scroll, roll or guess lists it in `meta.interactive` (hover doesn't count; the card shows an Interactive label) and keeps those controls inside its drawing, not in `ctx.controls`.
- **Motion is subtle:** draw the final state first (the page is complete at rest), then animate once in `ctx.onEnter(...)`: grow, draw on, count up, settle. Use `dur(ctx, ms)` so reduced motion gets none. Never loop motion except quiet ambient effects (a coastline breathing), and stop them in the cleanup.
- **Sound:** call a role, `ctx.sound.appear/highlight(i)/step/land(intensity)/reveal/done`, or `play(values)`; the old names (`whoosh/pop/tick/plink/chime`) map onto them. One sound per meaningful event, never per frame; physics impacts call `land(speed 0..1, { x })` from a collision event (`settle: true, fill` when a ball comes to rest), `roll(amount, x)` while things move, and `tap(x)` for many small marks landing. It is silent until the viewer turns sound on, and `chartreuse render` puts the same sounds in the MP4.
- **Copy:** `title` states the finding in sentence case; `howToRead` is one sentence; `summary` starts "Use a … to/when …". Plain British English, no exclamation marks.
- **Units come from the data:** every number field in `meta.json` has a `unit` (as readers see it) and a `format` (percent, count, decimal, currency, compact). Print numbers with `num(ctx, field)` and size scales with `domainFor(ctx, values, field)` (`src/lib/kit.ts`): never type the example's unit, a fixed 0–100, a fixed maximum or the example's topic into index.ts. Constants tied to the example (a reference line, a target) go in `meta.hints` and draw only when present. `npm run qa:units -- <id>` checks a chart with rescaled data.

## Check before you finish

```bash
npm run catalog          # must print your charts and no problems for them
npx tsc --noEmit         # fix errors in your own folders
```

Then open `http://127.0.0.1:5274/charts/<id>` when a dev server is running.
