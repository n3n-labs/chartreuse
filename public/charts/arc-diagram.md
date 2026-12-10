# Arc diagram

> Use an arc diagram to show links between items laid out on one line, when the order of the items carries meaning.

- Data type: Movement between stages (`flow`)
- Free (MIT): install with `npx chartreuse add arc-diagram`, or registry item `/r/arc-diagram.json` (until the npm package is out, only the registry item works)
- Example: **23 World Cup finals, and only eight nations have ever won one** (Men's FIFA World Cup finals, winner and runner-up, 1930–2026)
- How to read it: Each arc is one final, running from the winner to the runner-up; teams are ordered by finals played.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9 (best 16:9)

## Use it when
- items have a natural order or ranking along one line
- you want repeated links between the same pair to stand out
- there are up to about 30 items and 60 links

## Avoid it when
- more than six colour groups (the rest share one grey ink)
- the network is dense (use an adjacency matrix)
- position in two dimensions matters (use a force network)
- links have large volumes (use a chord or Sankey)

## Data it needs
A list of rows, one object per row (the example has 23): `year`, `winner`, `runnerUp`, `score`, `extraTime`, `penalties`, `decisiveMatch` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `year` (year): the tournament
- `winner` (category): the team that won the final; its arc takes the colour of its group in hints.groupOf (one ink when there are no groups)
- `runnerUp` (category): the team that lost it
- `score` (text): the score after extra time, before penalties
- `extraTime` (category): true when the final went to extra time
- `penalties` (text): the shoot-out score, or null
- `decisiveMatch` (category): true for 1950, which ended in a final group rather than a final

## Interactions, motion, sound
- hover or tap an arc to read the final's score
- hover a team to light every final it played
- Play replays the finals from 1930
- Motion: The arcs draw themselves in the order the finals were played; the team circles pop up along the line.
- Sound: A pop per arc on hover, pitched by the winner's colour group. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "arc-diagram",
  "title": "23 World Cup finals, and only eight nations have ever won one",
  "subtitle": "Men's FIFA World Cup finals, winner and runner-up, 1930–2026",
  "data": "/charts/arc-diagram.data.json"
}
```

## Source
List of FIFA World Cup finals, Wikipedia (CC BY-SA 4.0), retrieved 2026-12-01: https://en.wikipedia.org/wiki/List_of_FIFA_World_Cup_finals

Note: 1950 had no final; the deciding match of its final group (Uruguay 2–1 Brazil) is shown. West Germany and Germany are kept apart as FIFA records them.

Live: /charts/arc-diagram · Manifest: /charts/arc-diagram.json · Tags: network, links, football, World Cup, sport, history, rivalry
