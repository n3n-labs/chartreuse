# Icon quadrant

> Use an icon quadrant to sort a few named things into four groups by two measures, with a small icon and the name beside each point.

- Data type: Several measures per item (`relationships`)
- Free (MIT): install with `npx chartreuse add quadrant-icons`, or registry item `/r/quadrant-icons.json` (until the npm package is out, only the registry item works)
- Example: **Only animal foods, coffee and chocolate are heavy on both land and emissions** (18 foods, per kilogram: land used and greenhouse gases emitted across the supply chain, split at the median food)
- How to read it: Each icon is a food; the dashed lines split at the median food on each measure, and both axes are logarithmic.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9 (best 9:16)

## Use it when
- each item has a recognisable symbol (a food, a fuel, a vehicle, an app)
- two measures and a verdict per item, such as which corner it sits in
- 6 to 30 items, so every name fits beside its icon

## Avoid it when
- more than 30 items: icons shrink and names without room show only on tap (use the plain quadrant chart)
- the items have no natural icon, so the pictures add nothing
- items sit on the lines, so the corner is a coin toss

## Data it needs
A list of rows, one object per row (the example has 18): `food`, `land`, `emissions` required; `icon` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `food` (category): the item, hand-written beside its icon: right of it, else left, nudged or shortened, never hidden up to 30 items
- `icon` (text): the icon: a built-in name (beef, ham, drumstick, fish, shrimp, egg, milk, coffee, candy, nut, wheat, bean, apple, banana, carrot, wine, citrus) or your own SVG markup. Own SVG keeps only path, circle, rect, line, polyline, polygon and ellipse shapes (24x24 unless it has a viewBox); anything else draws a dot
- `land` (number, unit "m²", format decimal): land used per kilogram of food, m²
- `emissions` (number, unit "kg CO₂e", format decimal): greenhouse gases per kilogram of food, kg CO₂-equivalent

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap an icon to read both measures
- hover a corner's name to light its items
- Motion: The crosshair draws first, then each icon pops in near the centre and drifts out to its corner; the hand-written names follow.
- Sound: A soft scatter as the icons pop in, and a pop on hover pitched by corner; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "quadrant-icons",
  "title": "Only animal foods, coffee and chocolate are heavy on both land and emissions",
  "subtitle": "18 foods, per kilogram: land used and greenhouse gases emitted across the supply chain, split at the median food",
  "data": "/charts/quadrant-icons.data.json"
}
```

## Source
Greenhouse gas emissions per kilogram of food; land use per kilogram of food, Our World in Data, from Poore and Nemecek (2018), Science (CC BY 4.0), retrieved 2026-12-11: https://ourworldindata.org/grapher/ghg-per-kg-poore

Note: Global averages across farms and supply chains; the same food can differ several times between producers. Icons from Lucide (lucide.dev), ISC licence.

Live: /charts/quadrant-icons · Manifest: /charts/quadrant-icons.json · Tags: quadrant, 2x2, icons, pictogram, four groups, food, land use, emissions, climate
