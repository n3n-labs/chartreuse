# Magnitude dots

> Use magnitude dots to show totals as dots that each stand for a fixed amount, so millions become countable.

- Data type: One very big or small number (`scale`)
- Free (MIT): install with `npx chartreuse add magnitude-dots`, or registry item `/r/magnitude-dots.json` (until the npm package is out, only the registry item works)
- Example: **China has more electric cars on the road than the rest of the world combined** (Battery and plug-in hybrid cars on the road, 2015–2025; one dot is one million cars)
- How to read it: Each dot is a million electric cars; the four piles show where the world's 76 million were in 2025.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9 (best 16:9)

## Use it when
- big totals that are hard to imagine
- a few groups to compare
- growth over a few years, added dot by dot

## Avoid it when
- values below one unit (they round to nothing)
- many groups
- exact values matter (use bars)

## Data it needs
One object (not a list of rows) with keys `years`, `rows`; its fields: `years`, `rows.year`, `rows.China`, `rows.Europe`, `rows.United States`, `rows.Rest of the world`, `rows.world` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `years` (year): years available
- `rows.year` (year): the year
- `rows.China` (number, unit "cars", format count): electric cars on the road in China
- `rows.Europe` (number, unit "cars", format count): in Europe
- `rows.United States` (number, unit "cars", format count): in the United States
- `rows.Rest of the world` (number, unit "cars", format count): the world total minus the three
- `rows.world` (number, unit "cars", format count): world total

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a pile to read its total and share
- Play steps from 2015 to 2025, adding and removing dots
- Motion: On arrival the fleet fills year by year from 2015, dots bouncing into place.
- Sound: A pop on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "magnitude-dots",
  "title": "China has more electric cars on the road than the rest of the world combined",
  "subtitle": "Battery and plug-in hybrid cars on the road, 2015–2025; one dot is one million cars",
  "data": "/charts/magnitude-dots.data.json"
}
```

## Source
Electric car stocks, Our World in Data (International Energy Agency, Global EV Outlook (2026)) (CC BY 4.0), retrieved 2026-12-01: https://ourworldindata.org/grapher/electric-car-stocks

Note: Each group is rounded to the nearest million cars; Rest of the world is the IEA world total minus China, Europe and the United States.

Live: /charts/magnitude-dots · Manifest: /charts/magnitude-dots.json · Tags: unit dots, magnitude, electric cars, EV, transport, climate, countable
