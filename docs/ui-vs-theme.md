# App UI vs theme

**Rule.** A theme styles the chart only: the chart frame (`.cr-frame`: the chart page, the Studio stage, renders) and the drawing (`.cr-viz`, `.cr-tip`, annotations). The app UI (top bar, cards, panels, chips, dropdowns, inputs, Studio tabs, pricing plans) keeps one shape, one type set, the same spacing, borders, shadows and buttons in every theme. Colours may follow the paper and light/dark mode so the chart sits on its paper.

## App UI tokens (`src/theme.css`, after `tokens:end`)

| Token | Value | Used by |
|---|---|---|
| `--ui-r` | 12px | browse cards, family tiles, pricing plans, theme preset cards, theme builder, design demo panel |
| `--ui-r-sm`, `--ui-r-xs`, `--ui-pill` | 10px, 6px, 999px | scale for new UI (existing inputs, tabs and chips already use these fixed values) |
| `--ui-display` | Inter | logo, page titles, card titles, plan names and prices, section heads |
| `--ui-font` | Hanken Grotesk | body, nav, chips, inputs, selects, dropdowns, Studio panels, buttons |
| `--ui-mono` | Geist Mono | counts, labels, code, small caps labels |

The fonts are the ones `index.html` already loads. Inside `.cr-frame`, `.cr-viz` and `.cr-tip` the three font tokens map back to the theme's `--f-display`, `--f-body` and `--f-mono`, so a chart's title, controls and labels keep the theme's type.

## Audit: what each theme token reached before, and where it goes now

| Theme token | App chrome that used it (before) | Now |
|---|---|---|
| `--r` (2–24px) | `.cr-card` (browse cards), `.plan`, `.cr-builder`, `.cr-demo` | `--ui-r`. Only `.cr-frame` keeps `--r` |
| `--f-display` | logo, `.hero h1`, `.page-h h1`, `.st-h h1`, `h2.sec`, `.fam b`, `.cr-title` on cards, `.plan h2/.price`, `.cr-preset b`, `.cr-use h3`, `.cr-design h2`, `.st-gh h2`, Studio chart select | `--ui-display`; theme font inside a frame |
| `--f-body` | `body` (so every inherited UI text), chips, search and filter inputs, `.cr-sel*`, `.cr-drop-m`, `.cr-seg`, `.st-tab`, `.st-tag`, Studio inputs/rows/toggles, `.cr-buy`, `.cr-mob`, `.cr-int`, cite line and table on cards | `--ui-font`; theme font inside a frame |
| `--f-mono` | search count, `.filters-n`, picker labels, `.cr-pro`, `.getcode code`, `.side pre`, Studio labels/inputs/commands, theme builder fields and report, inline counts in Browse, Home, ChartPage | `--ui-mono` |
| `--f-hand` | none (annotations in charts only) | unchanged |
| `--fx-panel` | box-shadow on `.cr-card` and `.cr-frame` | `.cr-frame` only; cards have no theme shadow |
| `--fx-glow`, `--fx-gradient`, `--fx-shadow` | none (chart marks via `src/lib/lines.ts`) | unchanged |
| `--paper`, `--surface`, `--raise`, `--line`, `--hl` | page, top bar, cards, panels, inputs, dropdowns, borders | still followed (paper and mode). Shape does not change |
| `--fg`, `--fg-2`, `--muted` | all UI text | still followed; contrast checked per theme (below) |
| `--brand`, `--brand-ink`, `--brand-2` | links, focus rings, buy buttons, active ticks, `.cr-pro`, logo dot | still followed (accent colour only) |
| `--grain` | body grain overlay opacity | still followed (paper texture) |
| `--c1…c6` (and the optional `--c7`), `-line`, `-highlight`, patterns, dashes | card ink dot and hover border, logo dots, Studio swatches | still followed (they show the chart's inks) |

## Proof

`qa/ui-consistency.mjs` (needs a running server, `CR_URL=…`) opens /charts, /charts/archipelago, /studio/area, /themes (now the Studio's Style › Theme page) and /pricing in all 8 themes (Soft, dark, 1280) and compares computed styles of 18 chrome probes (top bar, logo, nav, chips, cards, titles, inputs, selects, dropdowns, Studio tabs, presets, builder, plans, buy button). On 2026-12-03 every UI probe matched across themes; only `.cr-frame` differs, as intended. It also checks that every page fits a 390px phone (the top bar folds its nav into a Menu button) and text contrast on each theme's paper.

Known contrast gap (from the theme preset, not this change): Iroshizuku light `--brand-ink` on `--brand` is 3.89:1 (buy button text).
