# Theme file format (contract between themes, render and the site)

A theme is one CSS file that sets Chartreuse's tokens. Load it **after** `chartreuse.css`; load `papers.css` after it for backgrounds and patterns. Every chart reads only these tokens, so a theme restyles every chart.

Every theme has **two tones, Soft and Bold, each in dark and light** (four token sets). Backgrounds (papers) and patterns are separate and work with any theme.

## Attributes on `<html>`

| Attribute | Values | Default (attribute absent) |
|---|---|---|
| `data-theme` | `dark`, `light` | the viewer's system setting |
| `data-tone` | `soft`, `bold` | the file's own default tone (`--tone` in its `:root`; `soft` for every built-in theme) |
| `data-paper` | `warm`, `cream` (Soft papers), `frost`, `steel` (Bold papers) | the theme's own paper tokens (iroshizuku's = warm; ink's = neutral grey: light #f2f2f2 page, #fafafa card, #161616 text; dark #111111 page, #181818 card, #ededed text) |
| `data-pattern` | `none`, `page-dots`, `card-dots`, `graph` | `none` |

Choosing a tone in a UI picks its first paper (Soft: warm, Bold: frost); any paper can still be chosen. Choosing ink picks its own neutral paper (the site's switcher does; `OWN_PAPER` in `src/lib/themeswitch.ts`).

## The theme file

```css
@import url("https://fonts.googleapis.com/css2?…");   /* optional, first line */
/* chartreuse theme: <name> · <description> */
/* tone: soft by default; data-tone="bold" on <html> switches to bold. … */
:root {                                   /* dark, default tone: every token */
  --paper: …; --surface: …; --raise: …; --fg: …; --fg-2: …; --muted: …; --grid: …; --line: …; --rest: …; --hl: …;
  --c1: …; … --c6: …; --fail: …;
  --c1-line: …; … --c6-line: …;
  --brand: …; --brand-ink: …; --brand-2: …; --grain: …; --tone: soft;
  --c1-highlight: #rrggbbaa; … --c6-highlight: …;
  --c4-pattern: url(#cr-hatch-4); --c4-dash: 6 3; …   /* optional: secondary encoding (ink) */
  --fx-glow: 3 .55; --fx-gradient: .26 0 .6; --fx-shadow: 2 4 .55; --fx-panel: …;   /* optional: depth effects (nebula); light blocks set their own */
  --f-display: …; --f-body: …; --f-mono: …; --f-hand: …;
  --r: 18px; color-scheme: dark;
}
@media (prefers-color-scheme: light) { :root:not([data-theme="dark"]) { /* light, default tone */ } }
:root[data-theme="light"] { /* light, default tone, repeated */ }
:root[data-tone="bold"] { /* dark, other tone: only --c1…--c6, --c1-line…--c6-line, --cN-highlight, the four fonts, --tone */ }
@media (prefers-color-scheme: light) { :root[data-tone="bold"]:not([data-theme="dark"]) { /* light, other tone */ } }
:root[data-tone="bold"][data-theme="light"] { /* light, other tone, repeated */ }
/* per-paper overrides: ink and line shades (and brand/fail where needed) that keep the checks on that paper */
@media (prefers-color-scheme: light) { :root[data-paper="cream"]:not([data-theme="dark"]) { --c1: …; --c1-line: …; … } }
:root[data-paper="cream"][data-theme="light"] { … }
… the same with [data-tone="bold"], and dark ones under (prefers-color-scheme: dark) / [data-theme="dark"]
```

- `--c1`…`--c6` are the series inks (fills) in fixed order; `--rest` is for marks that aren't highlighted; text never uses an ink.
- `--c1-line`…`--c6-line` are each ink's **line shade**, used for strokes, thin bars and small dots (the core applies them automatically: `src/lib/lines.ts`). If a theme omits them, `var(--cN-line, var(--cN))` falls back to the ink. In Bold they equal the inks; in Soft they are Bold's inks.
- `--c7`, `--c7-line`, `--c7-highlight` are an **optional seventh ink** (Iroshizuku sets them). Series 7 (`ctx.ink(6)`) uses `var(--c7, var(--c1))`, so a theme without it repeats c1 there, as it always did. A theme that sets `--c7` is checked on it too: c7 is a neighbour of c6 (all checks) and, for colour-blind readers, of c1; c7 against c1 under normal vision is its own check (`seventh`), a warning below ΔE 15 and a failure below 8. A six-ink file ends with `:root:root:root:root:root { --c7: initial; --c7-line: initial; --c7-highlight: initial; }` (written by the generator), so Iroshizuku's seventh, which `chartreuse.css` carries, never shows through another theme.
- `--c1-highlight`…`--c6-highlight` are translucent highlighter washes (`#rrggbbaa`): each line shade at ~30% (light) or ~28% (dark), thinned until `--fg` on it, laid over the surface and over the paper, keeps ≥ 4.5:1. For annotations (highlighter marks behind text), never for data.
- **Fonts belong to the tone.** Soft: `--f-display` "Inter" (load it with the `opsz` axis: `family=Inter:opsz,wght@14..32,400..800`; browsers pick the display cut for large text by themselves, `font-optical-sizing: auto`), `--f-body` "Hanken Grotesk", `--f-mono` "Geist Mono". Bold: "Geist", "Geist", "Geist Mono". Every theme also sets `--f-hand` "Shantell Sans", used only by annotations, never body text. A theme whose type is its point keeps its own families in both tones: newsprint (Playfair Display, Source Serif 4, IBM Plex Mono), mono (Space Mono, IBM Plex Sans), blueprint (Archivo, DM Mono). Theme files `@import` every family they use.
- **Secondary encoding (optional; the ink preset uses it).** `--cN-pattern: url(#cr-hatch-N) | url(#cr-dots-N) | url(#cr-cross-N)` fills that ink's big marks with a pattern, and `--cN-dash: <dasharray>` dashes its lines. The core does it, only while the theme sets them (`src/lib/lines.ts`): it puts the paint servers in one hidden `<svg id="cr-patterns">` (6 px tiles: the ink with `--surface` stripes, dots or crosses), rewrites big fills from `var(--cN)` to `var(--cN-pattern, var(--cN))`, and sets `stroke-dasharray: var(--cN-dash)` on lines (`line`, `polyline`, shapes with no fill) unless the chart set its own dash. Small dots and thin bars keep the line shade, unpatterned. Canvas charts don't get patterns. After swapping theme CSS on a live page, call `refreshPatterns()`.
- **Depth effects (optional; the nebula preset uses them).** Depth from light, never perspective: no skew or tilt. Set in `:root` (dark) and the light blocks, shared by both tones; the core honours them only while a theme sets them (`src/lib/lines.ts`), and canvas charts skip them.
  - `--fx-gradient: <top lift> <base depth> <highlight>` (0-1 each, e.g. `0.26 0 0.6`): big fills in `var(--cN)` fill with `url(#cr-grad-N)`, a vertical gradient from the ink (mixed with white by the lift at the top, the ink at 55%, mixed with black by the depth at the base); bars (big rects) also get a 1px top highlight in white at that opacity. Keep the depth 0 in dark mode so no fill drops below its checked contrast.
  - `--fx-shadow: <dy> <blur> <opacity>` (px, px, 0-1): a soft drop shadow under bars. Shadow and highlight are one filter, `cr-lift`.
  - `--fx-glow: <blur> <opacity>`: a bloom (`cr-glow`) on lines and small dots in an ink; never on `<line>` elements or marks with a flat box.
  - `--fx-panel: <box-shadow list>`: the card and frame's shadow (`src/theme.css`), e.g. an inset 1px ink ring, a faint inner glow and a drop shadow.
  - The gradients and filters live in the same hidden `<svg id="cr-patterns">` (rebuilt by `refreshPatterns()`). Filters never replace one the chart set, and are off under `prefers-reduced-motion` and on any chart with more than 400 marks (`FX_MAX`); gradients stay. Fills with a `--cN-pattern` keep the pattern.
- Checks every set passes: neighbouring inks ΔE ≥ 8 (OKLab ×100) under protan and deutan simulation and ≥ 15 under normal vision, for fills and for lines; Bold fills ≥ 3:1 on the card; Soft fills ≥ 2:1; line shades ≥ 3:1; text ≥ 4.5:1. (Tritan is not gated.) Text on every highlighter ≥ 4.5:1. With a secondary encoding, also **every pair** of inks (not just neighbours): the same pattern (fills) or dash (lines) needs ΔE ≥ 15 normal and ≥ 8 protan/deutan; a different one needs ΔE ≥ 8 (`LIMITS.encoded`).
- Fonts: a theme may start with an `@import` of a Google Fonts stylesheet, as its first line.
- Built-in themes live in `src/themes/<name>.css` (generated by `npm run themes`); `iroshizuku` is the default, Soft by default, and `src/theme.css`'s tokens are generated from it.

## Papers and patterns (`papers.css`)

`src/themes/papers.css` sets, per paper and mode, the page and text tokens (`--paper --surface --raise --grid --line --rest --hl --fg --fg-2 --muted`) and the pattern tokens:

- `--pattern-dot`: dot colour (dots ~1.1 px radius every 16 px);
- `--pattern-grid`: graph line colour, and `--pattern-grid-tile`, a 14 px SVG tile (as a `url(data:…)`) whose lines stop ~1.75 px short of each crossing, Midori-style. Data URIs can't read variables, so the tile is written per paper and mode.

Patterns are CSS backgrounds: `page-dots` on `body`, `card-dots` and `graph` on `.cr-card` / `.cr-frame`. Never drawn in a chart's SVG.

## Tools

- `chartreuse theme --preset <name> [--tone soft|bold] [--paper <name>] [--pattern <name>] [--out path]` writes a preset (free). `--tone` sets the file's default tone; `--paper` bakes that paper into the file so it stands alone; `--paper` or `--pattern` also writes `papers.css` next to it.
- `chartreuse theme --from "#hex,#hex" [--tone soft|bold] [--font "Name"] [--name brand] …` builds one (Pro).
- `chartreuse render --theme <file|preset>` uses this format; it should set `data-tone`, `data-paper`, `data-pattern` and `data-theme` on `<html>` the same way.
