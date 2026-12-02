# Chartreuse design language

The rules every Chartreuse theme keeps, for people and for agents. A theme changes colours, type and corners; it never changes these rules. The site shows this page at `/design`.

## Colour

- **At most six inks, always in the same order.** Series take `--c1`, `--c2` … `--c6` in turn (`ctx.ink(0..5)` in a chart). Never more than six: fold the rest into "Other", or use one ink in shades. The order is part of the theme's safety: neighbouring inks are checked against each other.
- **Grey for what isn't highlighted.** Marks that are not the point of the chart use `--rest`, so the highlighted ones stand out without a seventh colour.
- **Text is never a series colour.** Labels, values and titles use the text tokens (`--fg`, `--fg-2`, `--muted`). Name a series in text next to its mark instead of colouring the words.
- **No hex colours in charts.** Charts read only the tokens, which is why one theme file restyles all 200 charts.
- **Two tones.** Every theme comes Soft and Bold, each in dark and light. **Bold**: deeper, saturated inks, every fill at least 3:1 on the card. **Soft**: lighter pastel fills (at least 2:1; they work as filled shapes with dark labels) and, for each ink, a deeper **line shade** (`--cN-line`, at least 3:1).
- **Lines and small dots use the line shade, automatically.** Any stroke in `var(--cN)`, and any dot or bar thinner than about 6 px, draws in `var(--cN-line)`; big fills keep the ink. Charts don't do anything for this (`src/lib/lines.ts`); `ctx.line(i)` and `tokens.line0..5` are there for canvas.
- **Readable by colour-blind readers.** Neighbouring inks stay at least ΔE 8 apart (OKLab ×100) under simulated protanopia and deuteranopia, and at least ΔE 15 under normal vision, for fills and for lines, in every tone and mode.
- **Readable contrast.** Line shades are at least 3:1 against the card on every paper; text tokens are at least 4.5:1 against every background they sit on.
- **Brand colour is for the frame, not the data.** `--brand` marks links, buttons and the selected value; series use the inks.

## Paper and pattern

- **The background is its own choice**, separate from the theme: any theme on any paper. Soft papers are warm (warm paper and graphite, the default; notebook cream and amber dusk), Bold papers are cold (frost and slate; steel and Shin-kai navy). Choosing a tone starts on its first paper.
- Each theme carries small per-paper adjustments so its line shades stay at least 3:1 on every paper.
- **Patterns** (dots on the page, dots in the card, graph squares) are drawn behind the chart with CSS, faint (about 1.2 to 1.35:1), never inside the chart and never under text that has to pass a contrast check.

## Type

- Three families: `--f-display` for titles and big numbers, `--f-body` for labels and prose, `--f-mono` for values and axes.
- Titles state the finding in sentence case. One sentence says how to read the chart. Plain British English, no exclamation marks.

## Motion

- **The resting chart is complete.** Draw the final state first; a reader who never scrolls or plays still sees everything.
- **Animate once, subtly,** when the chart comes into view: grow, draw on, count up, settle. Nothing loops except a quiet ambient effect, which stops when the chart goes.
- **Reduced motion gets none.** When the reader asks for reduced motion, charts show the final state only.

## Sound

- **Off until the viewer turns it on.** Sound is synthesised in code (Web Audio, no audio files) and silent by default. Videos from `chartreuse render` carry the same sounds (`--silent` for none).
- **Roles, not noises.** Charts say what happened and the theme decides how it sounds: `appear` (a chart or group comes in), `highlight` (a mark is picked), `step` (a Play step, a slider), `land(intensity)` (something lands or collides; impact speed sets pitch and loudness), `reveal` (a hidden layer is shown), `done` (the motion finished, a toggle was set), plus `play(values)` (a series as notes) and `speak` (read aloud; never in videos). The old names map onto them: whoosh → appear, pop → highlight, tick → step, plink → land, chime → done.
- **Three sets, following the look.** **Soft** is paper and wood: marimba and woodblock tones, a soft pencil scratch when a chart appears, a paper flick for a reveal. **Bold** is glass and click: crisp short clicks and glassy bell chimes. **Quiet** (the ink theme) plays fewer, lower, softer sounds: no appear or reveal, and only the firmer landings. The set follows `data-tone` on `<html>` at play time; a theme can choose one with `--sound-theme: soft|bold|quiet`.
- **One sound per meaningful event, never per frame.** Repeats are throttled per role, and bursts of landings are capped (at most five in 200 ms), so a hundred balls patter instead of roar.
- **Gentle and even.** Every sound is trimmed to the same peak for its role (big moments about -15 dBFS, a mark -16, a step -21), through a soft limiter, so nothing jumps out or clips. Videos are levelled to about -18 LUFS with peaks under -1.5 dBFS.

## Interaction

- Every mark can be read: hover or tap shows its label and value in the tooltip and the detail strip.
- Charts with steps (years, stages) get a Play scrubber and Read aloud.
- Labels never overlap, and charts stay readable at 375 px wide.

## Themes

- A theme is one CSS file of tokens for dark and light (format: `docs/theme-format.md`). Load it after `chartreuse.css`.
- Ready-made: iroshizuku (the default, Soft), newsprint, mono, neon, sorbet, blueprint. `npx chartreuse theme --preset <name> [--tone bold] [--paper cream] [--pattern page-dots]` writes one.
- Pro builds your own from 1 to 3 brand colours: `npx chartreuse theme --from "#hex,#hex" --name brand`. It makes both tones, moves the inks until every check above passes in dark and light on every paper, and prints the checks.
- On the page: `data-tone="soft|bold"`, `data-paper="warm|cream|frost|steel"`, `data-pattern="none|page-dots|card-dots|graph"` and `data-theme="dark|light"` on `<html>`.
