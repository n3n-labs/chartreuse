# Zoom ladder

> Use a zoom ladder, after Powers of Ten, to walk a reader across many orders of magnitude one familiar thing at a time, each about ten times bigger than the last.

- Data type: One very big or small number (`scale`)
- Free (MIT): install with `npx chartreuse add zoom-ladder`, or registry item `/r/zoom-ladder.json` (until the npm package is out, only the registry item works)
- Example: **From a water molecule to the visible universe is a climb of more than 36 powers of ten** (Lengths of 30 things, from 280 picometres to 870 yottametres, in metres)
- How to read it: The window zooms so each thing fills it; the ladder on the right lists every rung, smallest at the bottom, with its power of ten.
- Interactive: zoom
- Phone: Not recommended for mobile (On a phone the chart isn't the main thing on screen (checked by eye)) · Video formats: 9:16 (best 9:16)

## Use it when
- sizes or distances that span many orders of magnitude
- readers need familiar stepping stones to feel the jumps
- an explainer that zooms in or out

## Avoid it when
- the values sit within one or two orders of magnitude (use bars)
- readers must compare many values at once (use a log axis)
- there are no familiar things to anchor each step

## Data it needs
A list of rows, one object per row (the example has 30): `thing`, `metres`, `asListed`, `description` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `thing` (category): what is measured
- `metres` (number, unit "m", format count): its length, height, width or distance, metres
- `asListed` (text): the value as the source lists it, with its SI prefix
- `description` (text): the source's description, shortened

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- click or tap a rung to zoom to it
- hover a rung or a circle to read its size
- Play climbs the whole ladder, zooming at each step
- Motion: On arrival the view zooms out smoothly from a water molecule to the tallest-known human; every step after that is a continuous logarithmic zoom.
- Sound: A whoosh when you jump to a rung; a soft pop on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "zoom-ladder",
  "title": "From a water molecule to the visible universe is a climb of more than 36 powers of ten",
  "subtitle": "Lengths of 30 things, from 280 picometres to 870 yottametres, in metres",
  "data": "/charts/zoom-ladder.data.json"
}
```

## Source
Orders of magnitude (length), Wikipedia (CC BY-SA 4.0), retrieved 2026-12-01: https://en.wikipedia.org/wiki/Orders_of_magnitude_(length)

Note: Each thing is drawn as a circle as wide as its length, standing on a shared floor. Distances (Earth to the Sun, to Andromeda) are drawn the same way, as widths.

Inspired by: [Powers of Ten](https://www.eamesoffice.com/the-work/powers-of-ten/), Charles and Ray Eames (linked, not copied).

Live: /charts/zoom-ladder · Manifest: /charts/zoom-ladder.json · Tags: powers of ten, orders of magnitude, zoom, log scale, size, distance, space, science
