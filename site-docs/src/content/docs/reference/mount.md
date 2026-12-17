---
title: mount()
description: The one function that draws a Chartreuse chart into an element, and its options.
---

```ts
import { mount } from "./chartreuse/lib/mount";

const stop = mount(el, render, { meta, data });
// later
stop();
```

`mount` draws a chart into `el` with its title, how-to-read line, controls, detail strip, Play scrubber and source line, and returns a function that removes it and stops any timers, sounds or simulations.

## Arguments

| Argument | Type | |
|---|---|---|
| `el` | `HTMLElement` | Where to draw |
| `render` | `ChartRender` | The chart's default export, from `chartreuse/charts/<id>/index` |
| `options` | `MountOptions` | Below |

## Options

| Option | Type | Default | |
|---|---|---|---|
| `meta` | `ChartMeta` | required | The chart's `meta.json`, spread with your `title` and `howToRead` (the line under the title) |
| `data` | any | required | Your rows, in the chart's shape |
| `source` | string, object or `false` | `meta.source` | The credit line. A string for your data; `false` for none |
| `title` | boolean | `true` | Show the title and how-to-read line |
| `hints` | object | none | Your words for the chart's sentences and settings (the keys in `meta.hints`), e.g. `{ headlineVerb: "were product updates" }` |
| `look` | object | none | A [Studio look](/docs/guides/studio-and-looks/) |
| `addons` | array or `null` | the chart's own | [Callouts and underlines](/docs/guides/callouts/); `[]` for none |
| `physics` | object | the look's | Physics settings, for physics charts |
| `feel` | object | the look's | Motion feel over the look's |
| `height` | number or function | auto | The height the drawing may fill |
| `autoplay` | boolean or object | `false` | Step through the chart's Play steps by themselves (used by `render`) |

## The example's words stay with the example

A chart's `meta.hints` hold words and settings written for its example data (stacked-100's "was recycled", a map's centre). An installed `meta.json` carries a stamp of its example (`example`), so when `data` is not the example's, `mount` leaves those hints out, the chart uses neutral wording built from your rows, and the console names what was left out. Hints you set yourself, in `hints` or by editing `meta.hints`, always apply. It also warns when your data is drawn under the example's `title` and `howToRead`.

## Styles

Import `chartreuse/chartreuse.css` once. Load a [theme](/docs/guides/themes/) after it to restyle every chart.

## Motion, sound and accessibility

- Motion plays once when the chart scrolls into view. With reduced motion turned on, charts show their final state.
- Sound stays off until the viewer turns it on from the chart's card.
- Every mark can be read by hover or tap, which sets the tooltip and the detail strip. On charts that bind their marks with `bind()` (212 of 218 charts), the keyboard reads them too: Tab reaches one mark per chart, arrow keys and Home/End move between marks, Escape hides the tooltip. A data table of the chart's rows is available from its controls.
