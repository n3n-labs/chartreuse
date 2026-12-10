# Metro map

> Use a metro map to show journeys through stages: each item is a coloured line, each stage a station, and where two lines meet is an interchange.

- Data type: Movement between stages (`flow`)
- Free (MIT): install with `npx chartreuse add metro-map`, or registry item `/r/metro-map.json` (until the npm package is out, only the registry item works)
- Example: **Argentina rode the longest line of the 2022 World Cup, through two penalty shoot-outs** (2022 FIFA World Cup knockout stage, every match from the last 16 to the final)
- How to read it: Each line is a team; every station is a match where two lines meet, and a line ends with a bar where its team went out.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9, 9:16 (best 9:16)

## Use it when
- items pass through the same ordered stages
- some items meet or merge at a stage
- a playful view of a bracket, a pipeline or a career path

## Avoid it when
- the stages have no order
- the values at each stage matter more than the path (use a Sankey)
- more than about 20 lines

## Data it needs
A list of rows, one object per row (the example has 16): `round`, `date`, `team1`, `team2`, `score`, `pens`, `winner` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `round` (category): the stage: Round of 16, Quarter-finals, Semi-finals, Final or Match for third place
- `date` (date): the match date
- `team1` (category): the first team
- `team2` (category): the second team
- `score` (text): the score after extra time
- `pens` (text): the penalty shoot-out score, or null
- `winner` (category): the team that went through

## Interactions, motion, sound
- hover or tap a line to read a team's whole journey
- hover or tap a station to read the match
- Play steps through the matches in date order
- Motion: The lines are laid like track from the first round to the final, and the stations appear round by round.
- Sound: A soft pop on hover, pitched by team. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "metro-map",
  "title": "Argentina rode the longest line of the 2022 World Cup, through two penalty shoot-outs",
  "subtitle": "2022 FIFA World Cup knockout stage, every match from the last 16 to the final",
  "data": "/charts/metro-map.data.json"
}
```

## Source
World Cup 2022 (worldcup.json), openfootball (football.db) (CC0 1.0 (public domain)), retrieved 2026-12-01: https://github.com/openfootball/worldcup.json

Note: Scores include extra time; penalty shoot-outs are shown separately.

Inspired by: [Tube map](https://en.wikipedia.org/wiki/Tube_map), Harry Beck (linked, not copied).

Live: /charts/metro-map · Manifest: /charts/metro-map.json · Tags: metro map, subway map, transit, bracket, tournament, stages, football, sport, playful
