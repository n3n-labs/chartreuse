# Size silhouettes

> Use size silhouettes to compare physical sizes directly: draw each object to the same scale, side by side on one ground line.

- Data type: One very big or small number (`scale`)
- Free (MIT): install with `npx chartreuse add size-silhouettes`, or registry item `/r/size-silhouettes.json` (until the npm package is out, only the registry item works)
- Example: **Finished in 2010, the Burj Khalifa still stands 149 metres above the next-tallest building** (The world's eight tallest completed buildings, architectural height in metres)
- How to read it: Each tower is drawn to the same scale on the same ground, its height to the tip; the faint lines inside mark every fifth floor.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9, 9:16 (best 9:16)

## Use it when
- physical objects whose size people can picture
- 2 to 10 items where the shape helps recognition; the outline is the hint shape: tower (setbacks, a spire, floor lines), box or column
- the gap between the biggest and the rest is the story

## Avoid it when
- the quantities are not physical sizes
- exact differences of a few per cent matter (use a dot plot)
- the real shapes matter more than the heights (use photos or real outlines)

## Data it needs
A list of rows, one object per row (the example has 8): `building`, `metres` required; `rank`, `floors`, `city`, `country`, `year` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `rank` (number, unit "rank", format count): optional: rank by height (the rows' order is used)
- `building` (category): each object's label (the building)
- `metres` (number, unit "m", format count): architectural height, metres; sets the outline's height
- `floors` (number, unit "floors", format count): optional: floors above ground; draws a faint line every fifth floor
- `city` (place): optional: a note under the label (the city)
- `country` (place): optional: shown in the tooltip (the country)
- `year` (year): optional: a year under the label (the year completed; the hint yearWord goes before it in the tooltip)

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a tower to read its height, floors and year
- Motion: The towers rise out of the ground one after another, tallest first.
- Sound: A soft pop on hover, pitched by rank. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "size-silhouettes",
  "title": "Finished in 2010, the Burj Khalifa still stands 149 metres above the next-tallest building",
  "subtitle": "The world's eight tallest completed buildings, architectural height in metres",
  "data": "/charts/size-silhouettes.data.json"
}
```

## Source
List of tallest buildings, Wikipedia (from the Council on Tall Buildings and Urban Habitat) (CC BY-SA 4.0), retrieved 2026-12-01: https://en.wikipedia.org/wiki/List_of_tallest_buildings

Note: The outlines are generic setback towers drawn by code; only the height and floor count carry data.

Live: /charts/size-silhouettes · Manifest: /charts/size-silhouettes.json · Tags: silhouettes, to scale, size comparison, buildings, skyscrapers, cities, architecture
