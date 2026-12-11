---
title: Chart to MP4 from data
description: Turn CSV or JSON into an animated chart MP4, GIF or PNG on your own machine with npx chartreuse render. Vertical, square or landscape, with sound.
head:
  - tag: title
    content: "Chart to MP4 from data: animated chart video in one command | Chartreuse docs"
---

:::caution[Not on npm yet]
<!-- prelaunch: remove these notes once `chartreuse` is on npm and the repo is public -->
The `chartreuse` npm package and the GitHub repo aren't public yet, so `npx chartreuse add` and `npx chartreuse render` don't work today. What works now: install a chart's source from the registry at `https://chartreuse.dev/r/<id>.json` ([one command, no package](/docs/start/quickstart/#without-the-npm-package)).
:::

To make an animated chart video from your data, run two commands:

```bash
npx chartreuse add bar-race
npx chartreuse render bar-race --data rows.json --format mp4 --size 1080x1920
```

You get an MP4 (H.264, 30 fps) of the chart's own motion, with a quiet sound track, made on your machine. Nothing is uploaded.

## Why this way

- **Your data, not a template.** Every one of Xs your rows. Your column names are paired with the chart's fields, and the CLI asks for `--field` when it would be guessing.
- **Sized for where it goes.** `1080x1920` for Reels, Shorts and TikTok, `1080x1350` or `1080x1080` for posts, `1920x1080` for slides and YouTube.
- **Free and open source.** MIT. The small "Made with Chartreuse" mark turns off with `--no-mark`.
- **Agents can do it too.** An agent with a shell runs the same command and checks the exit code; a broken render exits 1.

## Formats

| Format | You get |
|---|---|
| `mp4` | Video with the chart's sounds, quiet by default (about -30 LUFS) so it sits under a voice-over |
| `gif` | Silent, loops, 15 fps; kept under 5 MB |
| `png` | The final frame, or the frame at `--at <seconds>` |

## Common jobs

- **A chart from a CSV:** `npx chartreuse render sorted-bars --data sales.csv`. CSV works for charts whose data is one list of rows; for the others (a bar chart race's years by countries, for example) pass JSON in the shape of the chart's `data.json`.
- **A vertical video for Instagram Reels:** `--size 1080x1920` (the default)
- **No sound:** `--silent`
- **Your own title and source:** `--title "..." --source "Source: ..."`
- **Your brand:** `--theme ./brand.css`, or `--look look.json` from the [Studio](/studio)

Which charts read well on a phone: every chart page says whether it works on mobile and lists the video sizes it suits.

Full options: [Record a video, GIF or PNG](/docs/guides/video/) and the [CLI reference](/docs/reference/cli/).
