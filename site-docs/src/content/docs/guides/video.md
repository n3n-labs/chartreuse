---
title: Record a video, GIF or PNG
description: Turn any chart's motion into an MP4 with sound, a looping GIF or a still PNG, on your own machine.
---

:::caution[Not on npm yet]
<!-- prelaunch: remove these notes once `chartreuse` is on npm and the repo is public -->
The `chartreuse` npm package and the GitHub repo aren't public yet, so `npx chartreuse …` and `npx chartreuse render` (render ships in the package) don't work today. What works now: install a chart's source from the registry at `https://chartreuse.dev/r/<id>.json` ([one command, no package](/docs/start/quickstart/#without-the-npm-package)).
:::

`chartreuse render` opens the chart in a headless browser on your machine and steps its motion frame by frame. Nothing is uploaded.

```bash
npx chartreuse add bar-race
npx chartreuse render bar-race --data rows.json --format mp4 --size 1080x1920
```

## Formats

| Format | What you get |
|---|---|
| `mp4` (default) | H.264 at 30 fps with the chart's own sounds (AAC). Sound is quiet by default, about -30 LUFS, so it sits under a voice-over. |
| `gif` | Silent, loops forever, 15 fps, 1080 wide. Over 5 MB it is re-encoded smaller, then sped up just enough to fit, and it tells you by how much. |
| `png` | The settled final frame, or the frame at `--at <seconds>`. |

## Sizes

`--size WxH`, both even, from 200 to 4096.

| Size | For |
|---|---|
| `1080x1920` (default) | Vertical video: Reels, Shorts, TikTok |
| `1080x1350` | A portrait post |
| `1080x1080` | A square post |
| `1920x1080` | Landscape video, slides |
| `1500x600`, `844x390` | Wide banners and a phone held sideways; the title moves to a column on the left |

Each chart lists the formats it passes at (`ratios` in `meta.json`, and on its page). For phone video, pick a chart marked *works on mobile*.

## With your data

```bash
npx chartreuse render dumbbell --data rows.json \
  --title "Life expectancy rose in every region" \
  --how "Years at birth, 1950 and 2023" \
  --source "Source: UN World Population Prospects 2024"
```

See [Use your own data](/docs/guides/your-data/) for `--field`, `--hint`, `--label`, `--unit` and `--format field=kind`.

## Sound

An MP4 carries the sounds the chart makes while it plays, and nothing else. Charts sound as they draw (a swish as a sankey flows in, pops as marks land), so the video carries that; hover sounds don't happen in a render. Races, counters and physics charts have the fullest tracks. GIF and PNG are always silent, and so is a screen recording you make yourself. For a reel, treat Chartreuse as the motion and add voice-over or music in your editor.

- `--sound-level ambient|soft|normal`: about -30, -24 or -18 LUFS (default `ambient`).
- `--sound-volume 0-1` on top of that, or `--silent` for no sound track.
- `--sound-theme quiet|bold` picks the sound set. By default it follows the tone: bold for the bold tone, else quiet.

## Carousels and 4:5 slides

Every chart renders at `--size 1080x1350` with the portrait layout (chart first, title fitted to two lines). The `ratios` a chart lists (16:9, 9:16) are the formats it was checked at, not the only ones it draws at.

When the slide carries its own headline, eyebrow or page number, frame the chart instead: render it landscape without its title, and place it in the lower part of the 4:5 slide under your headline.

```bash
npx chartreuse render dumbbell --data rows.json --format png --size 1920x1080 --no-title --out chart.png
```

A 1080x1350 slide with a 1080-wide 16:9 chart leaves about 740 px above it for the headline. Keep the credit line (`--source`) on the chart or put it on the slide.

## Fonts without a network

Renders load the theme's fonts from Google Fonts. Where that's blocked (CI, sandboxes), install them as packages and every render uses them, with no network at all:

```bash
npm i -D @fontsource-variable/inter @fontsource-variable/hanken-grotesk @fontsource-variable/geist-mono @fontsource-variable/shantell-sans
```

A theme with other fonts needs those families too (`@fontsource-variable/<name>`, or `@fontsource/<name>`). `--offline` blocks every network request; any family not installed then falls back to system fonts, and `render` names the packages to add.

## Timing

- `--speed 0.25-3`: chart time against video time. By default it's chosen from the chart's Play steps so a video lands around 8 to 15 seconds.
- `--seconds N`: a fixed length. By default it runs until the motion settles, plus 1.5 s.
- `--no-play` skips the chart's Play steps.

## Look and theme

- `--theme newsprint` or `--theme ./brand.css`, with `--mode dark|light`, `--tone soft|bold`, `--paper warm|cream|frost|steel` and `--pattern none|page-dots|card-dots|graph`.
- `--look look.json` applies a whole look from the [Studio](/docs/guides/studio-and-looks/). Flags you give override it.
- `--no-title` draws the chart alone; `--no-mark` leaves off the small "Made with Chartreuse" mark.

## Callouts and underlines

```bash
npx chartreuse render warming-stripes --callout "2024={label}: {value}, the warmest" --underline "warmest=1"
```

See [Callouts and underlines](/docs/guides/callouts/).

The full option list is in the [CLI reference](/docs/reference/cli/#render), or run `npx chartreuse render --help`.
