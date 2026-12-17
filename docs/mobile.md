# Charts on phones and in video formats

Every chart's `meta.json` carries one line, just above `"source"`, from the mobile audit:

```json
"mobile": "adapts", "mobileNote": "Draws its own phone layout below 520px", "mobileChecked": "2026-12-02", "ratios": ["4:5", "9:16"], "bestRatio": "9:16",
```

- `mobile`: **works** (reads on a 390 px phone as drawn), **adapts** (draws its own phone layout when `ctx.width < 520`, and then reads), or **desktop** (best on a wider screen).
- `mobileNote`: why, in one line ("Smallest labels are 8.7 px on a 390 px phone").
- `ratios`: the video and image formats it passes at, from 16:9, 1:1, 4:5 and 9:16; `bestRatio`: the one it suits most.

Where it shows: a label on every card and chart page ("Works on mobile", "Adapts to mobile", "Not recommended for mobile"; the note and formats on hover or tap), the chart page's "Phones and video" box, Browse's "Works on mobile" filter (works and adapts), `catalog.json`, `llms.txt`, the `.md` pages, the MCP server (`suggest_charts` takes `mobile_only` and `ratio`, and returns `mobile`, `mobile_ok`, `ratios`, `best_ratio`) and search (a query that mentions a phone, mobile, a reel, vertical or 9:16 lifts the charts that fit). On a phone, a `desktop` chart keeps its full 600 px drawing, scrolls sideways inside its card and says "Best on a wider screen".

## The rule

A chart **works on a phone** when all of these hold on a 390 × 844 phone (its own page, light, reduced motion) and in its 9:16 render, measured by `qa/mobile-audit.mjs` (`qa/mobile-rule.mjs` is this list in code), and Jev agrees:

1. **No sideways scrolling**: the drawing scrolls sideways by less than 10% of its width.
2. **Readable text**: the smallest label in the drawing is at least 11 CSS px (SVG text measured as font-size × its on-screen scale; canvas text from the sizes the chart draws with).
3. **No overlapping labels**: no two labels' boxes overlap by more than a quarter of the smaller one (the same label drawn twice as a halo doesn't count).
4. **Nothing cut off**: no label sits outside the drawing where it can't be seen.
5. **Tappable**: at least 80% of the tappable marks are 24 px or more, or 24 px apart (WCAG 2.5.8), or a Play scrubber reaches every value.
6. **Fits the screen**: the drawing is no taller than the phone screen.
7. **Readable in a reel**: in the 9:16 render the smallest text is at least 28 px at 1080 wide, with no overlapping or cut-off labels.
8. **Jev, on the phone screenshot** (one yes/no each): every label readable without overlap; the chart is the main thing on screen; nothing cut off; marks big enough to see and tap. It passes when no answer is under 0.4 and they average 0.6 or more.

It is `adapts` rather than `works` when it gets there through its own phone layout. Otherwise it is `desktop`, and the note gives the first reason.

Phone landscape (`--size 844x390`) lays out at a phone's 844 × 390 CSS px, not 563 × 260, and any frame at least 1.9 times as wide as tall puts the title, how-to-read line and credit in a left column (32%) so the drawing keeps the full height; text charts that still overflow scale down whole (to 45% at most) instead of narrowing to one word per line.

A **format** (16:9, 1:1, 4:5, 9:16) is in `ratios` when the chart's `chartreuse render --size` at that format passes the same four Jev questions (`qa/ratio-shots.mjs`, `qa/mobile-jev.py`).

## Portrait renders and phone layouts put the chart first

- Portrait renders (9:16, 4:5) lay out at a phone's width (390 CSS px, scaled up to 1080), so they use the phone layout.
- **Title**: at most 2 lines, about 60 px at 1080 wide, shrunk to fit 2 lines down to 44 px; only past that a 3rd line. The subtitle is at most 2 lines at body size. On the site under 640 px the frame title is 20 px.
- **The plot fills the frame** (a portrait render centres a drawing that doesn't, in the space under the title, so it never sits in the top half with an empty bottom third; filling it is still the fix): the render tells the chart the height left (`ctx.height`); a phone layout should fill it (rows or the plot get taller) and use the full width: no dead band past the axis maximum, a label column only as wide as the longest label.
- **Marks grow with their space**: bars at least about 60% of their row pitch on phones.
- **The source line** wraps to 2 lines instead of being cut; "Made with Chartreuse" sits under it.

## Making a chart adapt

- The core keeps SVG text at 11 CSS px or more on narrow screens (`src/lib/textfit.ts`): bigger text needs room, so a 600-unit drawing usually needs its own layout.
- When `ctx.width < 520`, draw a viewBox about 340 wide. Then, as needed: vertical bars turn horizontal; more than about 8 categories become the top 7 plus "Other"; legends become labels on the marks (or rows under the drawing); time axes get fewer ticks and a short date format; long notes split into short lines; and, when `ctx.height` is set, rows or the plot grow to fill it.
- Relabel it once the layout lands: rerun the audit, the Jev check and `node qa/mobile-label.mjs <id>` for its id (always with ids: without them it rewrites every chart's meta.json). A `desktop` label adds `.cr-wide`, whose 600 px min-width stretches a phone layout and makes it scroll sideways; the audit measures any chart with a phone layout without that rule, so the relabel can see it. (26 charts carried a stale `desktop` label for this reason until 2026-12-11.)
- A person's decision after looking overrides the measured label: in `qa/mobile-audit.json`, set `charts.<id>.label` (`mobile`, `mobileNote`, `ratios`, `bestRatio`, the same four fields `mobile-label.mjs` writes), `checked` (the date it was looked at, which becomes `mobileChecked`) and `labelWhy` (who decided, why, and which measured rules it still fails). Use it only when the measured rule is wrong for that chart, never to hide a failure; `ok`, `fails` and `reason` stay as `verdict()` computes them.
- Hover is tap already: `bind()` answers a tap with the tooltip and the detail strip.
- Canvas charts draw their own text: scale fonts by `600 / ctx.width` on narrow screens.

## Run it

```bash
npx vite --port 5285                                     # a dev server; CR_URL points at it
CHARTREUSE_SITE=http://127.0.0.1:5285 npm run registry   # then unpack public/r and dist-pro/r into a temp project (CR_PROJ)
CR_URL=http://127.0.0.1:5285 CR_PROJ=$TMPDIR/cr-proj node qa/mobile-audit.mjs [ids…]   # measurements → qa/mobile-audit.json
CR_URL=http://127.0.0.1:5285 CR_PROJ=$TMPDIR/cr-proj node qa/ratio-shots.mjs [ids…]    # 16:9, 1:1, 4:5, 9:16 renders
cd ~/Neha/Content && infisical run --env=dev --silent -- python3 <chartreuse>/qa/mobile-jev.py [ids…]   # Jev → qa/mobile-audit.json
node qa/mobile-label.mjs [ids…]                          # the labels → meta.json
npm run catalog
```

Screenshots land in `qa/shots/mobile/` (not committed); `qa/mobile-audit.json` (committed) keeps every measurement, Jev answer and label per chart. A person can override a label after looking: `charts.<id>.label` in the audit file.
