# Add-ons

Add-ons are accessories a chart can wear without its own code drawing them. They are declared in data, drawn by the frame
(`src/lib/addons.ts`), and work on every chart that passes its marks to `bind()`.

## Built

| Add-on | What it does | Declared as |
|---|---|---|
| Callout | A short hand-written note tied to one data point, in one of three styles: **label** (the note right beside the mark: bars, lines, steps, slopes; the default), **ring** (a dot or a line's point ringed; a bar, tile, slice or state outlined along its own shape; the note as a caption under the drawing behind a matching ring, its line reserved when the chart mounts so a fitted frame has room: dense charts, and wherever no side of the mark is clear; chosen automatically when the spot is crowded), **arrow** (a hand-drawn arrow from the note to the mark: only when asked, for a mark standing among others with room round it). Neither a ring's line nor an arrow crosses the chart's text: a ring that would is drawn tighter, nudged off the text, as the mark's box trimmed clear of a letter under it, or (a dot whose label's box reaches into it) broken where the text sits; an arrow's note goes where its path and head stay clear. `"style"` picks one; left out, label or ring by the mark | `{ "type": "callout", "at": "2024", "text": "{label}: {value}, the warmest", "style": "label" }`. A callout that finds no drawn mark (or one too small to see, or a box filling the drawing) draws nothing; `render` prints a note |
| Underline | The title's key words stand out in one of two styles: **ink** (they take the colour of the mark the finding is about, the callout's or the highest value's, kept pastel by mixing with the text colour like the cards' titles on hover, and turn as the chart comes into view) or **underline** (a hand-drawn line under them). `"style"` picks one; left out, ink when the chart's marks use two or more colours and the finding's mark has one, otherwise the underline (on a one-colour chart the colour would tie the words to nothing) | `{ "type": "underline", "words": "warmest", "in": "title", "ink": 1 }` |

- **Where they come from:** `meta.annotations` (each chart's defaults; entries with `type`), a look's `addons` (the Studio's Add-ons group; `null` keeps the chart's own, `[]` shows none), or `chartreuse render --callout "at=text" --underline "words=ink"` (`none` removes). Each later source replaces the earlier one.
- **Finding a point:** a chart can say where its points are with `ctx.anchor((at) => [x, y])` in its svg's units. Otherwise the marks given to `bind()` are searched: a mark whose label is `at`, then a mark whose row has a value equal to `at`, then the mark for data row `at` (a number). A group that spans the chart points at its main shape; a long bar at its end.
- **Text:** `{label}` and `{value}` quote the mark's own tooltip words, so the note never retypes a number. Write the rest from the chart's title and data, never from outside facts.
- **Placement:** near the point first, then further out, then anywhere clear in the drawing. A note never covers text; if there is no clear place, it is not drawn. It has a halo of the card's colour so it reads over marks.
- **Checked:** `chartreuse render --callout-report file.json` writes what each callout placed, measured in page px: its style, the note's box, the mark's box, an arrow's tip, the rings, and the geometry (the note's overlap with any other text, its arrow's or ring's line over text, the tip's distance to the mark, a label's distance from it). `qa/callout-jev.py` renders every chart with a callout at 1080x1920 and 1920x1080 and fails a callout whose note covers text by more than 2 px, whose arrow or ring runs over text for more than 4 px, whose arrow tip ends more than 8 px from its mark, whose label sits more than 24 px from its mark, or whose ring wasn't drawn; then Jev reads full-resolution crops for meaning only: does the note name its own mark, and would a reader take it to be about that mark rather than one it sits beside (thresholds calibrated on `qa/callout-calibration.json`). `--callout-style label|arrow|ring` pins the style of `--callout`s for trying one.
- **Motion and sound:** the underline draws left to right as the chart comes into view; the callout waits until the chart has drawn itself (1.1 s), then the arrow draws (0.6 s) and the note fades in. No sound. Reduced motion shows both at rest. The look's `annotations: false` hides them.
- **Defaults:** 190 charts carry a title underline and 28 a callout: a callout only where it names the mark that proves the title and the drawing doesn't already show it (2026-12-05 review: 80 → 28). Charts with their own notes or a loved signature moment (callout, annotated-line, headline-card, story-steps, scrolly-scene, quiz-card, guess-reveal, face-off, fan-chart, bubble-pit, legend-filter-scatter, unit-dots) have none.

## Seen, not built yet

Other accessories that several charts already draw for themselves, and that could become add-ons the same way:

- **Badge:** the single key number in a dark pill, with a drawn up or down arrow (`ctx.note.badge`; big-number, headline-card).
- **Highlight:** a marker swipe behind a phrase or a number (`ctx.note.highlight`; dumbbell). Could take `{ "type": "highlight", "words": "...", "in": "title" | "note" }`.
- **Eyebrow:** small tracked caps above the title (`meta.eyebrow`, `ctx.note.eyebrow`); already data, could join the add-on list.
- **Winner ribbon:** a rosette or ribbon on the leading mark (bar-race leader, face-off winner, marble-race first place).
- **Count-up:** a big number that counts from zero to its value as the chart enters (big-number, progress-ring, counter-ticker); declared as `{ "type": "countup", "at": ... }`.
- **Reference line:** a labelled rule at a value from `meta.hints` (WHO guideline in bullet-chart, world average in sorted-bars).
- **Ring pulse:** the one-off expanding ring that marks a record when the arrow lands (callout chart).
