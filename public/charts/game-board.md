# Game board

> Use a game board to show a value that jumps up and down over time: the squares are the scale, ladders are big jumps up and snakes are big falls.

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse add game-board`, or registry item `/r/game-board.json` (until the npm package is out, only the registry item works)
- Example: **The Doomsday Clock has slid down 19 snakes and climbed only 8 ladders, and now sits 85 seconds from midnight** (Doomsday Clock settings by the Bulletin of the Atomic Scientists, 1947–2026, time to midnight)
- How to read it: Each square is 30 seconds to midnight, counting up from midnight at the bottom left; the pawn is the latest setting.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 9:16 (best 9:16)

## Use it when
- one measure on a bounded scale that jumps both ways
- the big jumps are the story
- a playful board-game frame suits the audience

## Avoid it when
- the series changes smoothly (use a line)
- many small moves matter as much as the big ones
- you compare several series

## Data it needs
A list of rows, one object per row (the example has 28): `year`, `seconds`, `reason` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `year` (year): the year the clock was set
- `seconds` (number, unit "seconds", format count): time to midnight, seconds; sets the square
- `reason` (text): the Bulletin's stated reason, shortened

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a snake or ladder to read that move and its reason
- hover or tap a square to read when the clock was set there
- Play hops the pawn through every setting since 1947
- Motion: The snakes and ladders draw themselves onto the board, then the pawn bounces from its 1947 square to today's.
- Sound: A soft pop on hover and when the pawn lands. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "game-board",
  "title": "The Doomsday Clock has slid down 19 snakes and climbed only 8 ladders, and now sits 85 seconds from midnight",
  "subtitle": "Doomsday Clock settings by the Bulletin of the Atomic Scientists, 1947–2026, time to midnight",
  "data": "/charts/game-board.data.json"
}
```

## Source
Doomsday Clock: timeline, Wikipedia (from the Bulletin of the Atomic Scientists) (CC BY-SA 4.0), retrieved 2026-12-01: https://en.wikipedia.org/wiki/Doomsday_Clock

Note: Only moves of four minutes or more are drawn as snakes and ladders; Play shows every move. Settings under two minutes fall between squares and sit at their exact place on the path.

Live: /charts/game-board · Manifest: /charts/game-board.json · Tags: snakes and ladders, board game, jumps, time series, doomsday clock, history, playful
