---
title: D3 bar chart example: the one that thought coffee orders were percentages
date: 2026-12-06
query: d3 bar chart example
summary: A D3 bar chart example should take its unit and range from your data. Mine passed every test and still drew coffee orders as percentages.
---
A good D3 bar chart example takes its unit and its range from your data, not from the example's. Chartreuse's [bar chart](/charts/sorted-bars) is plain D3 that you install as source, and it does that now. It didn't until I gave it coffee orders.

My D3 bar chart example passed every test I had. Then I gave it some made-up data, weekly coffee orders from 18 to 142, and it drew them as percentages. The biggest one said 97%, and the top bars ran off the edge.

The chart had quietly kept its example's unit and its range of 0 to 100. When I looked, 58 charts did something like this. No test caught it because the tests only ever gave each chart its own example data. Now every number field says its own unit, the range comes from your data, and a test feeds every chart numbers it has never seen.

The second bug was a legend. I exported a [grouped bar chart](/charts/grouped-bars) to a PNG, and it had three colours and no way to tell which was solar, wind and hydro. The key was in the toggle buttons under the chart, and exports leave out the buttons. Three charts had this problem. I'd looked at all three many times in the browser, where the buttons were right there.

Then I made a real video with Chartreuse, outside the project, the way someone else would. In one afternoon five things went wrong. An older version of Node gave an error that just said "fetch is not defined". With the site down, the command line tool said "fetch failed" and nothing else. The strangest was a row of faint dots next to the steep part of a line. They turned out to be dashes meant to bridge missing years, drawn in straight segments under the whole curve. Where the curve bent sharply, the straight dashes poked out from under it.

None of this is surprising in hindsight. Tests check the cases you thought of, and you only think of the cases you've already imagined. Using the thing for something real is how you find the rest. I should have done it on day one.

To try it:

```
npx chartreuse@0.1.6 add sorted-bars
```

You get the D3 file itself, so you can read and change every line. [Chartreuse vs D3](/guides/d3-alternative/) says when that's better than writing the chart yourself. If it saves you time, [a star on GitHub](https://github.com/n3n-labs/chartreuse?utm_source=blog) helps other people find it.
