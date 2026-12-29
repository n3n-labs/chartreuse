---
title: JavaScript chart library with sound: why mine played the wrong note at the right time
date: 2026-12-17
query: javascript chart library with sound
summary: How sound works in Chartreuse, a JavaScript chart library with sound, and why the first version was wrong: it played once while the chart kept moving.
---
Chartreuse is a JavaScript chart library with sound: every chart can make its own sounds, synthesised in the browser with Web Audio, off until the viewer turns them on, and recorded into the MP4 when you render. The sound follows the chart's motion, so a chart that draws for two seconds sounds for two seconds.

![A Sankey chart drawing itself: ribbons unroll from countries to energy sources, then to fossil or low-carbon](https://chartreuse.dev/log/media/sankey-sound.gif)

To hear it, [watch the MP4 with sound](https://chartreuse.dev/log/media/sankey-sound.mp4), or open the [Sankey chart](/charts/sankey), turn sound on in the top bar and replay it. The paper sound unrolls with the ribbons and is loudest mid-sweep.

It took me three tries to get there, and the first two were wrong in ways I find more interesting than the answer.

The first version gave charts sounds the way you'd give buttons sounds. A chart drew itself and something played. Hover a bar, a pop. Step through years, a click. It was fun for a minute. Then I had a page of twenty charts and it sounded like a toy shop. So the second version was a budget. Steps went silent, and the whole page got a cap of about three sounds a second, 320 ms apart. Every chart got its own mute. Sound in charts only works if it's rare, and you can't rely on each chart to be polite, so the page enforces it.

That fixed the noise. But one evening I went through the charts one by one, listening, and noticed the real problem. The sound wasn't connected to the motion. A [Sankey](/charts/sankey) would play its swish once at the start and be finished while the ribbons were still unrolling across the screen. Your eye was watching something move and your ear had already moved on. It felt wrong in a way I couldn't name until I saw the two timelines side by side.

The fix turned out to need no new animation code. Every chart already draws with D3 transitions, and each mark's transition says exactly when it starts, how long it takes and how it eases. So the sound reads those, and plays one voice that lasts exactly as long as the chart draws, loudest where the most marks are moving. The Sankey's paper now unrolls with the ribbons. [Sorted bars](/charts/sorted-bars) rustle while the bars are still growing. The [calendar quilt](/charts/calendar-quilt) rustles as the days fill in, brighter on busy days.

Then a second thing surprised me: the right sound depends on which way the chart moves. I had a rolling, gritty texture I loved, and it was great on a river of flows and terrible on a line chart. So charts that grow upwards climb a five-note scale in soft plucks, charts whose marks pop in get a few loose plucks from the same scale, lines and bars drawn left to right walk up it, and only flows and woven textures get the roll. Each chart records which way it moves in its own `meta.json`, and that picks the sound.

The mistakes along the way were the useful part. A rule meant to keep charts quiet while they drew turned out to silence every chart's entry sound, and the site suddenly felt dead. A closing chime on every chart got old within an hour. A whoosh that started loud and faded felt backwards; it wanted to be almost inaudible at first and arrive at the end. None of these showed up in a test. They only showed up by listening.

The answer I ended up with is that a chart's sound should be the sound of its motion, and nothing else. On 11 December that meant 190 charts with a sound chosen for how they move, and 28 that are silent on purpose: charts that move on their own all the time, charts you drive yourself, text and tables. Sound never carries the data alone. Every mark is still readable by hover, tap or a data table, and with reduced motion on, charts show their final state.

To hear it, open any chart and turn sound on, or install one and render it with its sound track:

```
npx chartreuse@0.1.6 add sankey
npx chartreuse@0.1.6 render sankey --data rows.json --format mp4
```

[Charts with sound](/docs/guides/charts-with-sound/) explains the sound sets, levels and how renders record it. If it's useful, [a star on GitHub](https://github.com/n3n-labs/chartreuse?utm_source=blog) helps other people find it.
