# Flow map

> Use a flow map to show volumes moving between places, with curved lines whose width is the volume.

- Data type: Values by place (`maps`)
- Free (MIT): install with `npx chartreuse add flow-map`, or registry item `/r/flow-map.json` (until the npm package is out, only the registry item works)
- Example: **All ten of the world's busiest flight routes are domestic; Jeju to Seoul tops them** (Scheduled seats both ways, 2025: the ten busiest domestic and ten busiest international routes)
- How to read it: Each arc joins two airports and thicker arcs carry more seats a year; the inset enlarges crowded East Asia.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9, 9:16 (best 9:16)

## Use it when
- volumes between pairs of places
- geography explains the flows
- up to about 30 flows

## Avoid it when
- hundreds of flows (they tangle; use a matrix or chord)
- the places' positions do not matter (use a Sankey)
- flows have no direction or size

## Data it needs
One object (not a list of rows) with keys `airports`, `routes`; its fields: `airports`, `routes.kind`, `routes.rank`, `routes.a`, `routes.b`, `routes.seats` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `airports` (place): airport name to [longitude, latitude]
- `routes.kind` (category): the kind of route (any values; colours, key and tooltip follow them)
- `routes.rank` (number, unit "rank", format count): rank within its list
- `routes.a` (place): first airport
- `routes.b` (place): second airport
- `routes.seats` (number, unit "seats", format count): scheduled seats both ways, 2025

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap an arc to read the route and its seats
- Motion: Each route is flown once, drawn from one airport to the other, busiest first.
- Sound: A pop on hover, higher for domestic routes. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "flow-map",
  "title": "All ten of the world's busiest flight routes are domestic; Jeju to Seoul tops them",
  "subtitle": "Scheduled seats both ways, 2025: the ten busiest domestic and ten busiest international routes",
  "data": "/charts/flow-map.data.json"
}
```

## Source
List of busiest passenger flight routes (OAG seat counts, 2025), Wikipedia, from OAG (CC BY-SA 4.0), retrieved 2026-12-01: https://en.wikipedia.org/wiki/List_of_busiest_passenger_flight_routes

Note: Seats scheduled, not passengers flown. Airport positions are the airports' published coordinates, rounded.

Live: /charts/flow-map · Manifest: /charts/flow-map.json · Tags: flow map, routes, flights, aviation, travel, arcs, origin destination
