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
| `meta` | `ChartMeta` | required | The chart's `meta.json`, usually spread with your `title` and `subtitle` |
| `data` | any | required | Your rows, in the chart's shape |
| `source` | string, object or `false` | `meta.source` | The credit line. A string for your data; `false` for none |
| `title` | boolean | `true` | Show the title and how-to-read line |
| `look` | object | none | A [Studio look](/docs/guides/studio-and-looks/) |
| `addons` | array or `null` | the chart's own | [Callouts and underlines](/docs/guides/callouts/); `[]` for none |
| `physics` | object | the look's | Physics settings, for physics charts |
| `feel` | object | the look's | Motion feel over the look's |
| `height` | number or function | auto | The height the drawing may fill |
| `autoplay` | boolean or object | `false` | Step through the chart's Play steps by themselves (used by `render`) |

## Styles

Import `chartreuse/chartreuse.css` once. Load a [theme](/docs/guides/themes/) after it to restyle every chart.

## Motion, sound and accessibility

- Motion plays once when the chart scrolls into view. With reduced motion turned on, charts show their final state.
- Sound stays off until the viewer turns it on from the chart's card.
- Every mark can be read by hover or tap, which sets the tooltip and the detail strip. A data table of the chart's rows is available from its controls.
