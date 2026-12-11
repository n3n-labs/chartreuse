---
title: What Chartreuse is
description: A chart library with motion and sound, for people and AI agents, grouped by the data you have and installed as source.
---

:::caution[Not on npm yet]
<!-- prelaunch: remove these notes once `chartreuse` is on npm and the repo is public -->
The `chartreuse` npm package and the GitHub repo aren't public yet, so `npx chartreuse …`, the MCP server and the agent skill don't work today. What works now: install a chart's source from the registry at `https://chartreuse.dev/r/<id>.json` ([one command, no package](/docs/start/quickstart/#without-the-npm-package)).
:::

Chartreuse is a chart library with **214 chart types**, each live on [chartreuse.dev](https://chartreuse.dev) with real public data and its source. It is built so that an AI agent can pick the right chart for someone's data and set it up correctly, and so that a person can do the same by hand.

All of it is free and open source under the MIT licence: every chart, the core, the CLI, the MCP server, video export and the theme builder. There is no paid tier and no account.

## How it is organised

Charts are grouped by **data type**, not by shape. You start from what your data is ("a number for each country", "monthly values for three years") and Chartreuse narrows it to the charts that fit. Every chart says when to use it and when not to.

| Data type | id | Your data |
|---|---|---|
| Values per item | `compare` | A number for each item, to see which is bigger and by how much |
| Shares of a total | `parts` | Counts or percentages that add up to one whole |
| Values over time | `time` | Years, months or dates: the trend, the cycle or the change |
| Several measures per item | `relationships` | Two or more numbers per item that move together |
| Many values of one measure | `spread` | Lots of readings: the range, the typical value or the odds |
| Movement between stages | `flow` | Things going from one state, place or step to the next |
| Groups within groups | `hierarchy` | Categories nested inside categories |
| Values by place | `maps` | Each value belongs to a country, region or point |
| One very big or small number | `scale` | A size to make people feel |
| Words and text | `text` | Words, quotes or sentences |

## What you get

- **Source, not a package.** `npx chartreuse add <id>` copies the chart and a small core into your project. You own the code and can change anything.
- **Plain DOM.** `mount(el, render, { meta, data })` draws a chart into any element, so it works in React, Vue, Svelte, Astro or a static page.
- **Motion and sound.** Each chart moves once when it scrolls into view. Sound stays off until the viewer turns it on.
- **Video.** `npx chartreuse render` records a chart's motion, with its sounds, to an MP4, a looping GIF or a PNG on your own machine.
- **Themes.** Eight ready-made themes, or your brand colours turned into a checked dark and light theme with `npx chartreuse theme --from`.
- **Agent tooling.** An [MCP server](/docs/agents/mcp/), an [agent skill](/docs/agents/skill/) and [`llms.txt`](/docs/agents/llms-txt/).

## Design rules every chart follows

- At most six colours, in the theme's fixed order. Marks that aren't the point are grey.
- Text is in text colours, never in a series colour, and labels never overlap.
- Readable at 375 px wide, with a note on each chart about how it does on phones.
- Motion is subtle and plays once.
- Every example uses real public data, credited on the chart.
