# Progress ring

> Use a progress ring to show one share of one whole, big and at a glance, with the number in the centre.

- Data type: Shares of a total (`parts`)
- Free (MIT): install with `npx chartreuse add progress-ring`, or registry item `/r/progress-ring.json` (until the npm package is out, only the registry item works)
- Example: **Almost three in four people now use the internet, up from one in six in 2005** (Share of the world's population using the internet, %, 2005 to 2025)
- How to read it: The ring fills to the share of people online; the bars beside it are every year, and clicking one turns the ring back to it.
- Phone: Not recommended for mobile (On a phone labels are hard to read or overlap (checked by eye)) · Video formats: 16:9 (best 9:16)

## Use it when
- one share is the whole story (a KPI, a goal, a completion)
- you have room for one big number
- readers will compare it with a past value or a target

## Avoid it when
- several parts (use a donut or a bar)
- comparing many rings side by side (use bars)
- the share can exceed 100%

## Data it needs
A list of rows, one object per row (the example has 21): `year`, `share` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `year` (year): the year
- `share` (number, unit "%", format percent, must stay a percentage): people using the internet, % of population

## Interactions, motion, sound
- hover or tap a year's bar to read it; tap to turn the ring to that year
- Motion: The ring sweeps from empty to the latest share while the number counts up; year bars rise in a row beside it.
- Sound: A pop on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "progress-ring",
  "title": "Almost three in four people now use the internet, up from one in six in 2005",
  "subtitle": "Share of the world's population using the internet, %, 2005 to 2025",
  "data": "/charts/progress-ring.data.json"
}
```

## Source
Individuals using the Internet (% of population), World (IT.NET.USER.ZS), World Bank World Development Indicators (International Telecommunication Union) (CC BY 4.0), retrieved 2026-12-01: https://data.worldbank.org/indicator/IT.NET.USER.ZS

Live: /charts/progress-ring · Manifest: /charts/progress-ring.json · Tags: progress, ring, radial, kpi, single share, internet, technology, gauge
