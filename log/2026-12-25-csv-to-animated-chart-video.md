---
title: CSV to animated chart video: how to make an MP4 from your data in one command
date: 2026-12-25
query: csv to animated chart video
summary: How to turn a CSV into an animated chart video: install a chart, run one render command, and get an MP4 with sound or a GIF, made on your own machine.
---
To turn a CSV into an animated chart video, run `npx chartreuse@0.1.6 add sorted-bars` and then `npx chartreuse@0.1.6 render sorted-bars --data your.csv --format mp4`. You get an MP4 of the chart drawing itself, with a quiet sound track, made on your machine with nothing uploaded.

![Sorted bars drawing in: the share of electricity from renewables for G20 countries, from Brazil at 87.3% down to Saudi Arabia at 2.2%](https://chartreuse.dev/log/media/csv-to-video.gif)

That GIF came from a plain CSV with two columns, country and share, and one command. Here is the [MP4 with sound](https://chartreuse.dev/log/media/csv-to-video.mp4) from the same command. These are the steps.

**1. Start with a CSV.** One row per item, a header row on top. This is the start of the file behind the video above:

```
country,share
Argentina,34.4
Australia,35.1
Brazil,87.3
```

**2. Install a chart.** This copies the [sorted bars chart](/charts/sorted-bars) into a `chartreuse/` folder in your project. It needs Node 18.17 or later.

```
npx chartreuse@0.1.6 add sorted-bars
```

**3. Render it.** Say what the numbers are with `--unit`, write the title as the finding, and credit your source.

```
npx chartreuse@0.1.6 render sorted-bars --data renewables.csv --unit share=% \
  --title "Five G20 countries make most of their electricity from renewables" \
  --source "Source: Ember and Energy Institute, via Our World in Data" \
  --format mp4 --size 1920x1080
```

Your column names don't have to match the chart's. The CLI pairs them by kind, a text column with the category and a number column with the value, and asks for `--field` when it would be guessing.

**4. Pick the size for where it's going.** `1080x1920` is the default, for Reels, Shorts and TikTok. Use `1080x1080` or `1080x1350` for a feed post and `1920x1080` for slides. Use `--format gif` for a silent loop in a README, or `--silent` for an MP4 without sound.

CSV works for charts whose data is one list of rows, which covers most bar, line, scatter and dot charts. Charts with nested data, like a [bar chart race](/charts/bar-race) of years by countries, take JSON in the shape of their `data.json` instead.

I built this for my own explainer videos, where I wanted each chart's own motion rather than a template. A chart that already knows how to move can just be filmed frame by frame. That's what the render does: it steps the chart's own clock, takes each frame, and records the sounds the chart makes on the same clock, so they stay in sync.

[Chart to MP4 from data](/docs/guides/chart-to-mp4/) lists every option. If it saves you time, [a star on GitHub](https://github.com/n3n-labs/chartreuse?utm_source=aeo) helps other people find it.
