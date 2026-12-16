# meta.json options for data

`npm run catalog` checks the required keys (`src/lib/types.ts`, `ChartMeta`). These options decide how the chart takes data that isn't the example's: `chartreuse render --data` and the Studio map the user's key names to yours (`cli/fields.mjs`), check the data (`cli/validate.mjs`), then draw.

## fields

One entry per key the chart reads, named by its path: `gw` for a key of each row when data.json is a list of rows; `countries[].mt` for a key inside an object's list. Write paths in that form: names in any other notation (`[0]`, `a, b`, `<source>`) aren't checked or mapped.

| Key | When | Effect |
|---|---|---|
| `type` | always: number, category, date, year, place, text, id | matching pairs a user's year with a year, a date with a date, text with text |
| `unit`, `format` | every number | `num()` and `domainFor()` print and scale by them; `--unit`/`--format` override |
| `description` | always | axis titles and tooltips read it; `--label field=text` overrides; never wording only the example can use |
| `sign: "non-negative"` | sizes drawn from zero (bars, areas, circles, counts) | refuses values below zero and all zeros, with a reason |
| `sign: "positive"` | log scales | refuses zero and below |
| `sign: "any"` | the drawing shows values below zero (a zero line, a signed axis, quantiles) | nothing refused; records that you decided |
| `series: true` | keys that are themselves data (one series per key: coal, gas…; letters; months) | any number of keys with any names; never renamed; checked for numbers and sign |
| `optional: true` | a key rows may leave out (a note, a record, a size) | not required; checked when given; the chart must draw without it |
| `fixed: true` | positions such as latitude | keeps its unit |
| `percentOnly: true` | shares of a whole | must stay 0–100 |

## hints

Every word and tuned setting that belongs to the example: nouns ("countries"), side names (`sides: ["men", "women"]`), a reference row (`reference: "World"`), group order and colours (`groups: [...]`), highlights, callouts, eras, views, a map centre. The chart reads them with a neutral fallback ("item", "A"/"B", computed extremes, groups in data order). **Users' data never gets the example's hints**: render and the Studio drop them and list them, and users set their own with `--hint key=value`. So the neutral fallback is what most people see; the fixture renders test it.

## shapes

A second input shape the chart also takes, when the example's shape is specific but the form is general (sankey: countries → sources → kinds; also `{nodes?, links: [{source, target, value}]}`):

```json
"shapes": [{ "when": ["links"], "fields": [
  { "name": "links[].source", "type": "category", "description": "…" },
  { "name": "links[].value", "type": "number", "unit": "…", "format": "count", "sign": "non-negative", "description": "…" },
  { "name": "nodes[].id", "type": "id", "optional": true, "description": "…" }]}]
```

Data with every `when` key at its top level (and the example without them) is checked against that shape's fields and passed on unrenamed; a CSV whose columns cover a one-list shape becomes that list. Detect the shape at the top of `render` and document it in `summary` or `useWhen` so agents find it.

## annotations, interactive, physics

`annotations` (callouts and title underlines, docs/addons.md), `interactive` (what the reader can do beyond hover), `physics` (the settings a physics chart reads): see `src/lib/types.ts` and the docs each names.

## labels

1 to 3 of the judged labels in `LABELS` (`src/lib/types.ts`): motion (the movement is the story), physics, gravity, asmr (calm, tactile, satisfying), fun, hand-drawn, data-art, story, classic. Pick what truly fits; a chart with `physics` settings takes physics or gravity. Don't add mobile, interactive or pointers: `labelsOf` derives them from `mobile`, `interactive` and a callout in `annotations`. Browse filters by all of them.
