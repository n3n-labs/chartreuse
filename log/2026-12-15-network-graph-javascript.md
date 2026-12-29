---
title: "Network graph in JavaScript: Africa's borders as a web"
date: 2026-12-15
query: network graph javascript
summary: How to make a network graph in JavaScript from a list of links, shown with Africa's land borders, where DR Congo touches nine neighbours.
---
A network graph in JavaScript draws things as circles and the connections between them as lines, and lets the layout find itself. Chartreuse's version is a D3 force network you install as source: give it a list of nodes and a list of links, and it sizes each node by any number you like.

For the example I wanted a network everyone already half knows, so I used the land borders of Africa. Each country is a circle sized by its population, and a line joins two countries that share a border. There are 55 countries and 106 borders.

When it starts, all the countries are bunched together in the middle. Then the forces push them apart and pull neighbours together, and after a second or two a loose map of the continent appears, drawn by nothing but who touches whom. Nobody told it where anything is. I still find that a little magical.

The hub is DR Congo, which touches nine neighbours, more than any other African country. The loners are the six island nations, which have no land borders at all. They float off on their own, and the chart gives them a dashed ring so they don't look like a mistake.

There's one honest caveat in the chart's notes. The borders come from a world map at one scale, and at that scale a tiny touch can be missed. Zambia and Botswana barely meet, at Kazungula on the Zambezi, and the map may not catch it. Every network is only as good as the list of links behind it.

You can drag any country and the rest follow, then settle. The chart is better on a wider screen than on a phone, because a web needs room.

One more thing I learned building it: for a while, searching my own site for "graph" found nothing, because "graph" was on the list of words to ignore. That's fixed.

```
npx chartreuse@0.1.6 add force-network
```

The [network graph page](/charts/force-network) shows the data it takes, and [visualize multi-agent systems](/guides/visualize-multi-agent-systems/) covers networks of agents. If it saves you time, [a star on GitHub](https://github.com/n3n-labs/chartreuse?utm_source=blog) helps other people find it.
