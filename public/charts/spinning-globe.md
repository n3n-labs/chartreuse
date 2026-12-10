# Spinning globe

> Use a spinning globe to show a value per country as a real sphere, with no map projection stretching the poles.

- Data type: Values by place (`maps`)
- Free (MIT): install with `npx chartreuse add spinning-globe`, or registry item `/r/spinning-globe.json` (until the npm package is out, only the registry item works)
- Example: **Almost every country was warmer than normal in 2024; half by more than 1 °C** (Average surface temperature in 2024 against each country's 1991–2020 average, °C)
- How to read it: Deeper shades were further above their usual temperature in 2024; the second ink marks the three countries that were cooler.
- Interactive: drag
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9 (best 9:16)

## Use it when
- a playful, tactile view of a world map
- polar or Pacific countries matter
- readers want to turn to their own country

## Avoid it when
- everything must be visible at once (use a flat map)
- precise comparison between distant countries
- print or still images

## Data it needs
A list of rows, one object per row (the example has 193): `id`, `name`, `v` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `id` (id): ISO 3166-1 numeric code
- `name` (place): the country
- `v` (number, unit "°C", format decimal): temperature anomaly, °C

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- drag to turn the globe
- hover or tap a country to read its anomaly
- hover a key row to show only that band
- Motion: The globe turns slowly on its own until dragged; colour spreads from the warmest countries outward.
- Sound: A pop on hover, pitched by band. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "spinning-globe",
  "title": "Almost every country was warmer than normal in 2024; half by more than 1 °C",
  "subtitle": "Average surface temperature in 2024 against each country's 1991–2020 average, °C",
  "data": "/charts/spinning-globe.data.json"
}
```

## Source
Annual temperature anomalies, Our World in Data (Copernicus Climate Change Service, ERA5) (CC BY 4.0), retrieved 2026-12-01: https://ourworldindata.org/grapher/annual-temperature-anomalies

Live: /charts/spinning-globe · Manifest: /charts/spinning-globe.json · Tags: globe, orthographic, 3D, temperature, climate, warming, drag, interactive
