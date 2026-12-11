# Spread atlas

> Use a spread atlas to show a change sweeping across the world over time: an illustrated world map where each country lights up the year its value crosses a line.

- Data type: Values by place (`maps`)
- Free (MIT): install with `npx chartreuse add spread-atlas`, or registry item `/r/spread-atlas.json` (until the npm package is out, only the registry item works)
- Example: **No country got 5% of its electricity from the sun in 2010; by 2024, 79 did** (Solar power's share of each country's electricity generation, 2000–2024, %)
- How to read it: Countries turn orange the year solar passes 5% of their electricity, deeper at 10% and 20%; each new one sends out a ring, and the bars count them by year.
- Interactive: slider
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9, 9:16 (best 16:9)

## Use it when
- one value per country per year, and the story is how many places have crossed a line
- a change that spreads: an adoption, a law, a milestone, an outbreak
- an illustrated, memorable world map for an explainer, a talk or a video

## Avoid it when
- the exact value per country matters more than crossing the line (use a map with a year slider)
- only one year (use a world choropleth)
- small island states carry the story (use a tile grid)

## Data it needs
One object (not a list of rows) with keys `years`, `rows`; its fields: `years`, `rows.id`, `rows.name`, `rows.v` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `years` (year): the years, in order; one step of Play each
- `rows.id` (id): ISO 3166-1 numeric code, matching world-atlas
- `rows.name` (place): the country
- `rows.v` (number, unit "%", format percent): solar's share of the country's electricity in each year, %; null where there is no data

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- Play or drag the scrubber to move through the years
- hover or tap a country to read its value that year and the year it first crossed the line
- hover a year's bar to count the places at the line and name the new ones; click it to jump there
- Motion: On arrival the map runs once through the years: each country fills in as it crosses the line and sends out a single glowing ring, and the year's bar lights up. At rest the map is flat and still.
- Sound: A soft tap for each year with new places, a pop on hover, and a closing chime. Quiet between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "spread-atlas",
  "title": "No country got 5% of its electricity from the sun in 2010; by 2024, 79 did",
  "subtitle": "Solar power's share of each country's electricity generation, 2000–2024, %",
  "data": "/charts/spread-atlas.data.json"
}
```

## Source
Energy dataset: solar share of electricity (solar_share_elec), Our World in Data (Ember; Energy Institute Statistical Review of World Energy) (CC BY 4.0), retrieved 2026-12-10: https://github.com/owid/energy-data

Note: 213 countries and territories have data; the map's 110m outlines leave out the smallest islands, which are still counted. The land and sea colours are an illustration (forest by latitude, sand for mostly-desert countries, ice at the poles); only the orange carries data.

Live: /charts/spread-atlas · Manifest: /charts/spread-atlas.json · Tags: world map, animated map, spread map, illustrated map, fantasy map style, atlas, values by country over time, milestone, threshold, adoption, diffusion, solar, electricity, energy, change over time
