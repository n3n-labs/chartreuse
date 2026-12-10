# Radial tree

> Use a radial tree to fit a wide hierarchy (dozens to a few hundred leaves) into a square, with the root in the centre and the leaves around the rim.

- Data type: Groups within groups (`hierarchy`)
- Free (MIT): install with `npx chartreuse add radial-tree`, or registry item `/r/radial-tree.json` (until the npm package is out, only the registry item works)
- Example: **The weasel family outnumbers the cats and the dogs: 70 species against 46 and 39** (Living carnivores (order Carnivora): 16 families and their 128 genera; dot size is the number of species in each genus)
- How to read it: Branches run from the order in the centre to each family, then out to its genera around the rim; blue is the dog-like half, orange the cat-like half.
- Phone: Not recommended for mobile (400 labels overlap on a phone) · Video formats: none passed; closest 16:9

## Use it when
- a tree with many leaves that would be too tall drawn top-down
- the shape of the whole tree matters more than reading every path
- two or three levels with names at the leaves

## Avoid it when
- readers must compare depths or lengths exactly (use a dendrogram or indented tree)
- leaf names are long
- fewer than about 20 leaves (a plain tree reads better)

## Data it needs
One object (not a list of rows) with keys `name`, `children`; its fields: `name`, `suborder`, `value`, `example`, `children` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `name` (category): the taxon: order, family or genus
- `suborder` (category): a family's suborder: Caniformia (dog-like) or Feliformia (cat-like)
- `value` (number, unit "species", format count): a genus's number of living species
- `example` (text): a genus's example common name
- `children` (id): the taxa below

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a genus to read its species count and an example
- hover a family's dot or band to light its genera
- Motion: Branches unfurl from the centre outwards, sweeping clockwise, then the genus names fade in around the rim.
- Sound: A pop on hover, pitched by suborder. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "radial-tree",
  "title": "The weasel family outnumbers the cats and the dogs: 70 species against 46 and 39",
  "subtitle": "Living carnivores (order Carnivora): 16 families and their 128 genera; dot size is the number of species in each genus",
  "data": "/charts/radial-tree.data.json"
}
```

## Source
Mammal Diversity Database (mdd.csv), American Society of Mammalogists, Mammal Diversity Database (CC BY 4.0), retrieved 2026-12-01: https://www.mammaldiversity.org/

Note: Living species only (extinct species excluded). Taxonomy follows the Mammal Diversity Database; other checklists split genera differently.

Live: /charts/radial-tree · Manifest: /charts/radial-tree.json · Tags: radial tree, tree of life, taxonomy, hierarchy, animals, mammals, carnivores, biology
