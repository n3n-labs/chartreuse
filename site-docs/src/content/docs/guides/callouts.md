---
title: Callouts and underlines
description: Point at the mark that proves your title, and make the title's key words stand out.
---

Two add-ons work on every chart without touching its code.

## Callout

A short hand-written note tied to one data point. `at` names the point: a mark's label, a data value such as `"2024"` or `"India"`, or a row index. `{label}` and `{value}` quote the mark's own words, so you never retype a number.

```json
{ "type": "callout", "at": "2024", "text": "{label}: {value}, the warmest" }
```

It has three styles, chosen from the mark unless you set `"style"`:

- **label**: the note right beside the mark (bars, lines, steps).
- **ring**: the mark ringed or outlined, the note as a caption under the drawing. Chosen when the spot is crowded.
- **arrow**: a hand-drawn arrow from the note to the mark. Only when asked.

A note never covers text. If there's no clear place, it isn't drawn.

## Underline

The title's key words stand out, either in the colour of the mark the finding is about (**ink**) or with a hand-drawn line (**underline**). `ink` 0 to 5 picks a theme colour.

```json
{ "type": "underline", "words": "warmest", "in": "title", "ink": 1 }
```

## Where to set them

Each later source replaces the earlier one:

1. `meta.annotations`: the chart's defaults.
2. A look's `addons`: `null` keeps the chart's own, `[]` shows none.
3. On the command line: `--callout "at=text"` (at most two) and `--underline "words=ink"`. `none` removes them.

```ts
mount(el, render, { meta, data, addons: [{ type: "callout", at: "North", text: "{label} led with {value}" }] });
```

Write notes from your data and your title, never from facts that aren't in the chart. With your own data, replace the chart's defaults: they name the example's points.

## Motion

The underline draws left to right as the chart comes into view. The callout waits until the chart has drawn itself, then the arrow draws and the note fades in. Reduced-motion settings show both at rest.
