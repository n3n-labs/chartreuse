# Cluster map

> Use a cluster map to show points on a 2D map grouped into labelled clusters: what sits near what, how big each group is, and where groups overlap. Takes any { points: [{ x, y, cluster, label?, size? }] }: embeddings laid out with UMAP or t-SNE (topics of requests to an AI agent, documents, support tickets), customer segments, or two measures per item with a group.

- Data type: Several measures per item (`relationships`)
- Free (MIT): install with `npx chartreuse add cluster-map`, or registry item `/r/cluster-map.json` (until the npm package is out, only the registry item works)
- Example: **Building web and mobile apps was the biggest cluster: one in four requests** (Sample data: 456 requests to an AI coding agent, embedded and grouped by topic)
- How to read it: Each dot is one request, placed so that similar requests sit close together, threaded to its nearest neighbours; each tag names a topic cluster and its share, and every cluster links to the hub of all requests.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: none passed; closest 1:1

## Use it when
- you have points with two coordinates (an embedding, a projection, two measures) and a cluster or group for each
- the story is which groups exist, how big they are and which sit near each other
- topic clusters of prompts, conversations, documents or tickets; customer segments
- between 30 and a few thousand points in up to six clusters

## Avoid it when
- the clusters nest several levels deep (use circle packing or a treemap)
- the two axes are measures people read values from (use a scatter plot)
- only the cluster sizes matter (use bars)

## Data it needs
One object (not a list of rows) with keys `sample`, `points`; its fields: `points[].x`, `points[].y`, `points[].cluster` required; `points[].label`, `points[].size` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `points[].x` (number, unit "units", format decimal): the point's position across (an embedding coordinate, or a measure)
- `points[].y` (number, unit "units", format decimal): the point's position up
- `points[].cluster` (category): the cluster or group the point belongs to; past six, the smallest share one ink
- `points[].label` (text): what the point is, shown on hover (optional)
- `points[].size` (number, unit "count", format count): the dot's size (optional)

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a dot for what it is
- hover or tap a cluster for its size, share and examples; the rest fade
- Motion: The points drift in from the middle and settle into their places, then the threads between neighbours light up and each cluster's link to the hub draws in, largest first, with its tag. Reduced motion shows the finished map.
- Sound: A soft note as each cluster closes and a chime at the end; a pop on hover. Quiet otherwise; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "cluster-map",
  "title": "Building web and mobile apps was the biggest cluster: one in four requests",
  "subtitle": "Sample data: 456 requests to an AI coding agent, embedded and grouped by topic",
  "data": "/charts/cluster-map.data.json"
}
```

## Source
Sample data: requests to an AI coding agent by topic (topics after Anthropic's Clio write-up), Chartreuse (sample written for this example), after Anthropic (CC0 1.0 (the sample); the write-up is linked, not copied), retrieved 2026-12-10: https://www.anthropic.com/research/clio

Note: Sample data, not real requests: positions come from a seeded generator, not a real embedding. The topics and their rough order follow Anthropic's Clio write-up, where web and mobile app development was the largest category. Swap in your own embedding and cluster labels.

Live: /charts/cluster-map · Manifest: /charts/cluster-map.json · Tags: clusters, cluster map, topic clusters, topic map, embeddings, UMAP, t-SNE, semantic map, segmentation, groups, scatter, hulls, AI agents, LLM, prompts, conversations, Clio, usage analysis, nearest neighbours, animated
