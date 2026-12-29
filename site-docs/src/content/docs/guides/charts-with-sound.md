---
title: Charts with sound
description: Every Chartreuse chart has its own sounds, made in the browser with Web Audio. Off until the viewer turns them on, and kept in the MP4 when you render.
head:
  - tag: title
    content: "Charts with sound: data sonification in JavaScript | Chartreuse docs"
---

All 218 Chartreuse charts make sound. Bars unroll with a paper whoosh, a zoom has a whoosh, and on many charts hovering a mark plays a note whose pitch follows the data (a continent, a category, a value).

## How it works

- **Made in the browser.** Sounds are synthesised with the Web Audio API. There are no audio files to load.
- **Off until the viewer says so.** Sound starts only when the viewer turns it on, and the choice is remembered.
- **Never noisy.** Sound marks single moments: a page plays at most about three sounds a second, and each chart can be muted.
- **Matches the look.** Two sound sets follow the chart's tone: `bold` (glass and click) and `quiet` (the default: the same sounds an octave lower and gentler). Charts that unroll left to right play a paper roll in both.

Each chart's page says what it sounds like (the `sound` line in its `meta.json`).

## In a video

`npx chartreuse@0.1.6 render <id> --data rows.json` records the same sounds into the MP4's sound track. Only the sounds the chart makes while it plays are recorded: its entry sound as it draws (a swish, pops as marks land), anything its Play steps mean, but not hover sounds, since nobody hovers in a render. GIF and PNG are silent. For reels, add voice-over or music in the edit.

- `--sound-level ambient|soft|normal` (about -30, -24 or -18 LUFS; `normal` by default; `ambient` sits under a voice-over)
- `--sound-volume 0-1`, or `--silent`
- `--sound-theme quiet|bold`

See [Chart to MP4 from data](/docs/guides/chart-to-mp4/).

## Accessibility

Sound adds to the chart; it never carries information alone. Every mark is readable by hover or tap, a data table is one click away, and with reduced motion turned on, charts show their final state.
