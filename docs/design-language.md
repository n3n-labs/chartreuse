# Chartreuse design language

The rules every Chartreuse theme keeps, for people and for agents. A theme changes colours, type and corners; it never changes these rules. The site shows this page at `/design`.

## Colour

- **Six inks, always in the same order (seven in Iroshizuku).** Series take `--c1`, `--c2` … `--c6` in turn (`ctx.ink(0..5)` in a chart). Plan for six: fold the rest into "Other", or use one ink in shades. A theme may add an optional seventh, `--c7` (Iroshizuku does): series 7 (`ctx.ink(6)`) takes it, and in a six-ink theme it repeats `--c1` as before; past seven the six inks repeat. The order is part of the theme's safety: neighbouring inks are checked against each other, and a seventh counts as a neighbour of c6 (and, for colour-blind readers, of c1).
- **Grey for what isn't highlighted.** Marks that are not the point of the chart use `--rest`, so the highlighted ones stand out without a seventh colour.
- **Text is never a series colour.** Labels, values and titles use the text tokens (`--fg`, `--fg-2`, `--muted`). Name a series in text next to its mark instead of colouring the words.
- **No hex colours in charts.** Charts read only the tokens, which is why one theme file restyles every chart.
- **Two tones.** Every theme comes Soft and Bold, each in dark and light. **Bold**: deeper, saturated inks, every fill at least 3:1 on the card. **Soft**: lighter pastel fills (at least 2:1; they work as filled shapes with dark labels) and, for each ink, a deeper **line shade** (`--cN-line`, at least 3:1).
- **Lines and small dots use the line shade, automatically.** Any stroke in `var(--cN)`, and any dot or bar thinner than about 6 px, draws in `var(--cN-line)`; big fills keep the ink. Charts don't do anything for this (`src/lib/lines.ts`); `ctx.line(i)` and `tokens.line0..5` are there for canvas.
- **Readable by colour-blind readers.** Neighbouring inks stay at least ΔE 8 apart (OKLab ×100) under simulated protanopia and deuteranopia, and at least ΔE 15 under normal vision, for fills and for lines, in every tone and mode.
- **A secondary encoding where colour runs out.** Inks closer than that (ΔE 8, never less) are allowed only with a second channel: a pattern on fills (hatch, dots, cross-hatch) and a dash on lines, applied by the core from the theme's tokens. A theme that uses it is checked on every pair of inks, not just neighbours. The ink theme (black and white) is the example: three solid greys a lightness step apart, three patterned ones in between.
- **Readable contrast.** Line shades are at least 3:1 against the card on every paper; text tokens are at least 4.5:1 against every background they sit on.
- **Brand colour is for the frame, not the data.** `--brand` marks links, buttons and the selected value; series use the inks.

## Paper and pattern

- **The background is its own choice**, separate from the theme: any theme on any paper. Soft papers are warm (warm paper and graphite, the default; notebook cream and amber dusk), Bold papers are cold (frost and slate; steel and Shin-kai navy). Choosing a tone starts on its first paper.
- Each theme carries small per-paper adjustments so its line shades stay at least 3:1 on every paper.
- **Patterns** (dots on the page, dots in the card, graph squares) are drawn behind the chart with CSS, faint (about 1.2 to 1.35:1), never inside the chart and never under text that has to pass a contrast check.

## Type

- Three families: `--f-display` for titles and big numbers, `--f-body` for labels and prose, `--f-mono` for values and axes; a fourth, `--f-hand`, only for annotations. They come with the tone: Soft is Inter (display cut) / Hanken Grotesk / Geist Mono, Bold is Geist / Geist / Geist Mono, both with Shantell Sans as the hand; a theme whose type is its point (newsprint, mono, blueprint) keeps its own.
- Titles state the finding in sentence case. One sentence says how to read the chart. Plain British English, no exclamation marks.

## Motion

- **The resting chart is complete.** Draw the final state first; a reader who never scrolls or plays still sees everything.
- **Animate once, subtly,** when the chart comes into view: grow, draw on, count up, settle. Nothing loops except a quiet ambient effect, which stops when the chart goes.
- **Reduced motion gets none.** When the reader asks for reduced motion, charts show the final state only.

## Annotations

- **Annotations point; they never carry data.** `ctx.note` draws them in code (`src/lib/annotate.ts`): a marker underline, a highlighter, a stat badge, a hand-drawn arrow, a short hand-written note and an eyebrow. No images, no model-made text.
- **One underline per chart,** under the one word that carries the claim, in an ink's line shade.
- **Highlighter for at most one phrase,** behind words or a region, in `--cN-highlight` (a light tint of the ink); text over it stays at least 4.5:1.
- **A badge for the single key number:** dark on light, light on dark, with a drawn arrow (never a typed glyph), the value in the display font and the label in tracked caps.
- **Arrows and notes sit in empty space** and point at a mark; they never cover data. Keep notes to a few words.
- **An eyebrow** is a few words of tracked caps above the title (`meta.eyebrow`, or `ctx.note.eyebrow`).
- **Tone-aware, one API.** Soft draws them by hand: wobbly marker strokes, a slight tilt, notes in `--f-hand`. Bold draws them straight and crisp, notes in the body font.
- **Motion:** each draws itself once after the chart's own entry (left to right, a sweep, a small spring); reduced motion shows them finished.

## Sound

- **Off until the viewer turns it on.** Sound is synthesised in code (Web Audio, no audio files) and silent by default. Videos from `chartreuse render` carry the same sounds (`--silent` for none).
- **Roles, not noises.** Charts say what happened and the theme decides how it sounds: `appear` (a chart or group comes in), `highlight` (a mark is picked), `step` (a Play step, a slider), `land(intensity, { x, settle, fill })` (something lands or collides; impact speed sets pitch and loudness; `settle` when it comes to rest, `fill` how full that spot already is), `reveal` (a hidden layer is shown), `done` (the motion finished, a toggle was set), `tap(x)` (one small mark placed among many), `roll(amount, x)` (things are moving; call it each frame, it is throttled), plus `play(values)` (a series as notes) and `speak` (read aloud; never in videos). The old names map onto them: whoosh → appear, pop → highlight, tick → step, plink → land, chime → done.
- **Three sets, following the look.** **Soft** is paper and wood heard up close, tactile rather than tonal (ASMR): wooden-bead clicks on pegs, each one slightly different in pitch, timing and colour; a ball settling with two or three ever-smaller rebounds, duller as its bin fills; a soft rolling grit while things move; fingertip taps on paper as squares land; a sheet sliding as a chart appears; a paper flick for a reveal; a small, close room under it all. No tunes (only `play(values)` uses notes). **Bold** is glass and click: crisp short clicks and glassy bell chimes. **Quiet** (the ink theme) plays fewer, lower, softer sounds: no appear or reveal, and only the firmer landings. The set follows `data-tone` on `<html>` at play time; a theme can choose one with `--sound-theme: soft|bold|quiet`.
- **Where it happens.** Pass `x` (0 left to 1 right) and the sound sits there in stereo.
- **One sound per meaningful event, never per frame.** Repeats are throttled per role, and bursts of landings are capped (at most five in 200 ms), so a hundred balls patter instead of roar; settling balls have their own budget.
- **Gentle and even.** No hard edges: hits start with a soft 2 ms attack. Every sound is trimmed to a set peak for its role (Soft: a landing -17 dBFS, a settle -16, a step -21, a tap -23; Bold: big moments -15, a step -17), through a soft clipper that leaves everything under -6 dBFS untouched. Videos are levelled towards -18 LUFS (sparse, tactile tracks land between -21 and -18) with peaks under -1.5 dBFS, limiting only rare stacked hits.

## Interaction

- Every mark can be read: hover or tap shows its label and value in the tooltip and the detail strip.
- Charts with steps (years, stages) get a Play scrubber and Read aloud.
- Labels never overlap, and charts stay readable at 375 px wide.

## Citations

- **Every chart credits its data,** small, under the chart and never over the plot or its labels: a brand dot, then "Source: Our World in Data · Life expectancy" (the publisher before any bracket, then the dataset's title, cut with an ellipsis). Muted text (`--muted`), about 11–12 px on the page; never an ink.
- **It arrives after the chart.** Once the chart's own entry motion settles, the dot blooms and the words write themselves in, left to right, once. Reduced motion: the line is simply there.
- **The full citation on hover, tap or Enter:** title, publisher, licence, "retrieved" date and "Open the source", in a small card that grows out of the dot below the line, over the buttons under the chart for a moment. It never covers the chart and never moves the layout; Escape, tabbing away or a tap elsewhere closes it.
- **In videos and images** the line sits bottom-left and the "Made with Chartreuse" mark bottom-right, both small, apart at 9:16, 16:9 and 1:1, and present in the final frame. CC BY sources stay credited.
- **Your own data gets your words:** `--source "Source: Eurostat, 2025"` with `chartreuse render --data`, or `source:` in `mount()`. Without them a render of your data says "Source: your data"; the example's source is never put on your data. `--no-source` (or `source: false`) only for your own data.

## Table view

- **Every chart has a Table button** that swaps the drawing for its data as a plain table, and back. The table's caption is the chart's title and source; numbers are in the mono font, right-aligned and formatted like the chart's; long tables scroll inside the card with the header kept in view.
- Nested data is spread into rows (a year's parts become one row each; a country's yearly list is laid against the years); trees list one row per node with its group path. The static chart pages carry the same table for agents.

## Themes

- A theme is one CSS file of tokens for dark and light (format: `docs/theme-format.md`). Load it after `chartreuse.css`.
- Ready-made: iroshizuku (the default, Soft), ink (black and white), newsprint, mono, neon, nebula (glow and depth), sorbet, blueprint. `npx chartreuse@0.1.6 theme --preset <name> [--tone bold] [--paper cream] [--pattern page-dots]` writes one.
- Pro builds your own from 1 to 3 brand colours: `npx chartreuse@0.1.6 theme --from "#hex,#hex" --name brand`. It makes both tones, moves the inks until every check above passes in dark and light on every paper, and prints the checks.
- On the page: `data-tone="soft|bold"`, `data-paper="warm|cream|frost|steel"`, `data-pattern="none|page-dots|card-dots|graph"` and `data-theme="dark|light"` on `<html>`.

## Where the Iroshizuku chart colours come from

A best guess from analysis in OKLCH, not a record: nothing in the repo records the original process, and each chart colour is matched to the Iroshizuku ink nearest in hue. All six dark-mode chart colours sit at one lightness (L .66) and nearly one chroma band (C .12 to .14), while the real inks range L .45 to .80 and C .09 to .21. So the palette was re-lit to even out six series on graphite, not uniformly desaturated. Light mode uses the same hues one step lighter for Soft fills (L .72), with deeper line shades (3:1 on paper). True Kon-peki is `#2c66af` (L .51, C .131, H 256).

| Chart colour | Nearest ink | Colourfulness | Lightness | Hue |
|---|---|---|---|---|
| c1 `#708ce8` | Ajisai / Kon-peki family `#1255a2` | x1.01 | +.21 | +14° (now retuned to Kon-peki's hue 256: `#5493e6`) |
| c2 `#d27831` | Fuyu-gaki `#ea5a10` | x0.73 | +.01 | +14° |
| c3 `#0eaa91` | Sui-gyoku `#037261` | x1.33 | +.17 | 0° |
| c4 `#9c7edd` | Murasaki-shikibu `#765fa8` | x1.24 | +.12 | 0° |
| c5 `#b98a07` | To-ro `#f0b018` | x0.84 | -.14 | +3° |
| c6 `#d56a8e` | Hana-ikada `#ed7e93` | x1.01 | -.06 | -9° |
| c7 `#576dc6` | Ajisai, the old c1 kept (`#708ce8`, H 269) | x1.00 | +.11 | +15° (H 271) |

**c7, the seventh ink (2026-12-11).** When c1 moved to Kon-peki's hue, Neha still liked the old periwinkle, so Iroshizuku keeps both: Kon-peki stays c1 and the old Ajisai-close periwinkle comes back as c7, a little darker than c1. At its old lightness it sat only ΔE 3 from the new c1 (under 1.5 for protan and deutan readers): two names for one colour. So c7 keeps its violet-leaning hue (OKLCH H about 271) and chroma (.14 dark, .13 light) and goes darker, at the values Neha approved: dark `#708ce8` to `#576dc6` (L .66 to .56, 3.75:1 on the graphite paper), Soft light fill `#84a0f6` to `#6a80d4` (L .72 to .62). The light line shade and Bold light fill (`#728de2` before) take the same hue and chroma at L .555, `#586cbf`: at the fill's L .62 the line sat too close to c1's line for colour-blind readers (c1's line deepens on the cream paper), and .555 is the first step that clears ΔE 8 there. No paper needs its own c7. Against c1 that is ΔE 10.4 (dark) and 8.7 to 10.6 (light, the low end on cream) under normal vision, and 8.0 to 11.3 under protan and deutan. Colour-blind readers get the full ΔE 8 in every tone, mode and paper (checked); under normal vision c7 and c1 stay short of 15, so the theme check reports that pair as a warning, not a failure. Series 7 sits next to c6, which it clears in full (ΔE 20 or more).
