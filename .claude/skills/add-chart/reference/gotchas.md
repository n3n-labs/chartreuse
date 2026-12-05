# Gotchas

Each one broke real charts (the 2026-12-05 sweep of all 201 charts and its fixes). The grade catches some; the rest you catch by reading your code against this list and looking at the renders.

## The chart only works for its example

- **Groups, series, categories and columns from the data**, never a constant list (six continents, three medals, Oxford/Collins/Merriam-Webster). A missing group crashed box-plot and violin; another dictionary drew off text-timeline's edge. Keep the example's order and colours through `hints.groups`, new groups after them, and fold past six into "Other".
- **Counts from the data**: no fixed grid (isometric-city crashed above 16 rows), no "exactly two books" (letter-frequency), no 12 months or 24 hours or 6 bins unless the data has them. Lay out any count in the documented range; past it, fold or say what's left out.
- **Periods at any grain**: dates may be years, months, days, hours or seconds (gantt was months-only; the agent test needed seconds). Pick axis ticks and duration words from the span. Hover by bisecting the real values, never by assuming one row per consecutive year.
- **Claims computed from the data**, never written for the example: "1957 was the busiest year", "London beat Paris", "ten times the start", Nobel names on another dataset's bins (physics-drop). Statistics come from the whole data, before any truncation for space (diff-view counted only the words that fit).
- **Special rows are optional**: a "World" total, a reference row, a record point. Use it when present, sum or skip it when not (waterfall crashed without "World").
- **Maps fit the data**: no US-only projection unless every point is in the US (spike-map), no fixed inset or centre.
- **Two named sides** (men/women, 1970/2023, fossil/low-carbon): the keys can stay, but every label comes from `hints` or the year in the field's description, with a neutral fallback.

## Bad input draws something wrong

- **Zero and negative values**: mark sizes `sign: "non-negative"` and log scales `sign: "positive"` so the CLI refuses them with a reason; otherwise draw a zero line and domains that include negatives. All zeros drew full-size bars (bar-race), negatives overflowed the frame (bubble, streamgraph).
- **No NaN, undefined or Infinity reaches the page**, in text, attributes or styles, visible or hidden: render scans the whole drawing and exits 1 (radar's hidden "undefined, for scale" failed). Build a text only when its value exists.
- **One item, an empty list, fifty items, very long names**: one item draws or refuses with a clear message (event-timeline threw on one event); fifty fold or scale; long names wrap, clip or shorten.

## Motion and layout

- **Animate values, not path strings**: an overshoot ease on `.attr("d", arc)` blends arc flags into invalid paths on every render (radial-clock). Use `.attrTween("d", …)` on the number.
- **Labels measured at entry scale**: text fitting (`src/lib/textfit.ts`) measures labels when marks first draw; marks that start at scale 0.01 got 1,800 px labels (us-hex-map). Start labelled marks at full size, or redraw labels once they land.
- **The frame's height**: portrait renders lay out at 390 CSS px wide and pass `ctx.height`; a drawing that ignores it leaves the bottom third empty. Phone landscape (844x390) puts the title in a left column and gives the drawing full height.
- **The video can't interact**: guess, quiz, drag and scroll charts rendered stuck on "Draw your guess here". The resting state or the Play steps must reveal the answer.
- **A callout is tied to its mark, and an arrow is the exception**: pick the style per chart (`"style"` in `meta.annotations`): `label` beside the mark for bars, lines and steps (the default), `ring` for dense charts (the note becomes a caption under the drawing), `arrow` only for a mark among others with room round it. Callouts aim at the mark `bind()` recorded for `at`. Draw the mark as one main shape per bound group (a dot, a bar), keep washes and highlights out of it (they are skipped as targets), and let marks settle: the arrow is re-aimed while they move. Check with `qa/callout-jev.py` (dumbbell's arrow once landed on its value's highlighter, scatter's on empty space).
- **A callout earns its place or goes**: the 2026-12-05 review removed 52 of 80, because the drawing already said it (a direct label, a highlighted mark, a big number, the title's ink) or no single mark carried the finding. Add one only to name the mark that proves the title when nothing else does. Removing one moves the title's ink to the highest mark: pin `"ink"` or `"style": "underline"` if that mark isn't the finding's. `render` prints a note when a callout finds no drawn mark; fix its `at`.
- **Text colour comes from classes** (`lab`, `v`, `big`): a fill set in code goes black on dark paper when the theme changes.

## Keys and hints

- **Users' data drops the example's hints.** The neutral fallback is the common case: render the fixture with no `--hint` and read it as a stranger would.
- **Field names are paths** (`rows[].share`), and keys that are data are `series: true` (letter counts keyed by letter, stacked-area's sources). Two number fields with unrelated names make the mapper ask which is which: that's expected; name fields plainly so similar user names match.
