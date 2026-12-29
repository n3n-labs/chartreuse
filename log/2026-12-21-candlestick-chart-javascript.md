---
title: How to make an animated candlestick chart in JavaScript
date: 2026-12-21
query: candlestick chart javascript
summary: How to make an animated candlestick chart in JavaScript, step by step: install it, shape your data, turn daily values into weekly candles, and render it to a GIF or MP4.
---
To make an animated candlestick chart in JavaScript, install the chart as source with `npx chartreuse@0.1.6 add candlestick`, give it one row per period with a date, open, high, low and close, and mount it in a page. The candles draw in week by week. It's plain D3, values can go below zero, and the same chart renders to a GIF or an MP4 from the command line.

![A candlestick chart of US oil in 2020: weekly candles fall from about 60 dollars to a low of −37 in the week of 20 April, then recover](https://chartreuse.dev/log/media/candlestick-oil-2020.png)

This is the [candlestick chart](/charts/candlestick) on chartreuse.dev. It draws US oil week by week through 2020, from the EIA's public daily series. Here is how to make an animated one with your own data.

**1. Install it.** Run this in your project. It copies the chart's source into a `chartreuse/` folder, so you own the code and can change it.

```
npx chartreuse@0.1.6 add candlestick
```

**2. Shape your data.** One row per period. The date is the start of the period. Open, high, low and close are numbers, and any of them can be negative.

```
[
  { "date": "2020-04-13", "open": 22.9, "high": 22.9, "low": 18.31, "close": 18.31 },
  { "date": "2020-04-20", "open": 18.31, "high": 18.31, "low": -36.98, "close": 15.99 }
]
```

**3. Mount it.** Put an empty element on the page and pass the chart your rows.

```
import "./chartreuse/chartreuse.css";
import { mount } from "./chartreuse/lib/mount";
import render from "./chartreuse/charts/candlestick/index";
import meta from "./chartreuse/charts/candlestick/meta.json";
import rows from "./my-weekly-rows.json";

mount(document.getElementById("chart"), render, { meta, data: rows });
```

**4. If you only have one value a day, build the candles yourself.** Most free data is like this. The oil series I used has one number per day, not four. So each candle is a week: the open is the last value of the week before, the close is the week's last value, and the high and low are the highest and lowest of those. This function does that.

```
function weekly(daily) {
  const weeks = new Map();
  for (const d of daily) {
    const t = new Date(d.date + "T00:00:00Z");
    t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); // back to Monday
    const key = t.toISOString().slice(0, 10);
    if (!weeks.has(key)) weeks.set(key, []);
    weeks.get(key).push(d.value);
  }
  const rows = [];
  let prevClose;
  for (const [date, v] of weeks) {
    const open = prevClose ?? v[0], close = v[v.length - 1];
    rows.push({ date, open, high: Math.max(open, ...v), low: Math.min(open, ...v), close });
    prevClose = close;
  }
  return rows;
}
```

It expects the daily rows sorted by date. Swings within a day won't show, so say so in the chart's note.

**5. Render it to a GIF or MP4.** The same command makes a looping GIF for a README or a post, or an MP4 with the chart's sound.

```
npx chartreuse@0.1.6 render candlestick --data rows.json --format gif --title "Oil went below zero for one week"
npx chartreuse@0.1.6 render candlestick --data rows.json --format mp4 --size 1920x1080
```

![The candlestick chart animating: candles fill in week by week, then the long wick drops below zero](https://chartreuse.dev/log/media/candlestick-oil-2020.gif)

There's [an MP4 with sound](https://chartreuse.dev/log/media/candlestick-oil-2020.mp4) too: a rising chord as the candles fill in, and one reveal when the longest wick reaches its end.

Two things caught me out. First, check what your low actually measures. The famous oil number for 20 April 2020 is minus 37.63 dollars, but that's where a futures contract settled. The EIA spot series says minus 36.98. Both are real, so the chart uses the series it draws and its note says why. Second, candlesticks need room. On a phone, a line of the closing values usually reads better.

[Your own data](/docs/guides/your-data/) covers renaming fields and units. If it saves you time, [a star on GitHub](https://github.com/n3n-labs/chartreuse?utm_source=blog) helps other people find it.
