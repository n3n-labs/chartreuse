// Chartreuse's contract. Every chart is a folder src/charts/<family>/<id>/ with three files:
//   meta.json  what it is, when to use it, its fields, motion, sound, and the data's source (ChartMeta below)
//   data.json  the example's real data, in the shape `meta.fields` describes
//   index.ts   `export default render` — draws into ctx.el with the helpers on ctx; returns an optional cleanup
// The catalogue, llms.txt, the .md pages and the JSON Schema are generated from meta.json files (scripts/catalog.ts).

export const FAMILIES = [
  { id: "compare", name: "Compare", blurb: "Values side by side: which is bigger, by how much." },
  { id: "parts", name: "Parts of a whole", blurb: "Shares that add up to one total." },
  { id: "time", name: "Over time", blurb: "How something changes, cycles or ranks over time." },
  { id: "relationships", name: "Relationships", blurb: "How two or more measures move together, or overlap." },
  { id: "spread", name: "Spread and odds", blurb: "Distributions, ranges and uncertainty." },
  { id: "flow", name: "Flow and networks", blurb: "Things moving between states, and what connects to what." },
  { id: "hierarchy", name: "Hierarchy", blurb: "Nested parts: trees, packs and layers." },
  { id: "maps", name: "Maps", blurb: "Values across real places." },
  { id: "imagined", name: "Imagined places", blurb: "Data drawn as invented lands, cities, gardens and skies." },
  { id: "scale", name: "Scale and size", blurb: "Sizes and orders of magnitude people can feel." },
  { id: "text", name: "Text and language", blurb: "Words, quotes and the structure of writing." },
  { id: "play", name: "Physics and play", blurb: "Data that falls, piles, bounces and balances." },
  { id: "story", name: "Story mechanics", blurb: "Reveals, guesses, steps and scrolls that walk a reader through." },
  { id: "generative", name: "Generative and data art", blurb: "Data steering patterns, textiles and flow." },
] as const;
export type FamilyId = (typeof FAMILIES)[number]["id"];

export type FieldType = "number" | "category" | "date" | "year" | "place" | "text" | "id";
export type Field = { name: string; type: FieldType; description: string };

export type ChartMeta = {
  id: string;                    // kebab-case, unique, the folder name
  name: string;                  // "Dumbbell"
  family: FamilyId;
  kind: "standard" | "niche";
  summary: string;               // answer-first: "Use a dumbbell to show one change per item: before and after."
  title: string;                 // the example's claim, sentence case: "Life expectancy rose in every region since 1950"
  subtitle: string;              // what is measured, unit
  howToRead: string;             // one sentence under the title: "Each line joins 1950 to 2023 for one region."
  useWhen: string[];
  avoidWhen: string[];
  fields: Field[];               // describes data.json
  interactions: string[];        // "hover a mark", "Play steps through years", "drag to zoom"
  motion: string;                // what moves and why
  sound: string;                 // what sounds and when (sound is off until the viewer turns it on)
  tags: string[];
  source: { title: string; publisher: string; url: string; license: string; retrieved: string };
  note?: string;                 // caveat on the data
  reference?: { title: string; author: string; url: string }; // published work that inspired it (linked, never copied)
};

export type Detail = { label: string; value: string; note?: string } | null;

export type Ctx = {
  el: HTMLElement;               // draw inside this; it is already sized to the card's width
  data: any;                     // data.json
  meta: ChartMeta;
  width: number;                 // el's width in px at render time
  reduced: boolean;              // prefers-reduced-motion: render the final state, no animation
  ink: (i: number) => string;    // categorical colour i (0-5), a CSS var string; never more than six
  rest: string;                  // CSS var for resting marks (not highlighted)
  tokens: Record<string, string>;// resolved colours for canvas: ink0..ink5, fg, muted, grid, rest, surface, paper, fail
  fmt: (v: number, unit?: string) => string;
  svg: (w: number, h: number) => import("d3").Selection<SVGSVGElement, unknown, null, undefined>; // responsive viewBox svg appended to el
  canvas: (w: number, h: number) => { cv: HTMLCanvasElement; g: CanvasRenderingContext2D }; // hi-dpi canvas appended to el
  tip: { show: (html: string, e: Event) => void; move: (e: Event) => void; hide: () => void };
  detail: (d: Detail) => void;   // the strip under the chart: the selected mark's label and value, large
  sound: Sound;
  play: (steps: number, onStep: (i: number) => void, labels?: string[]) => void; // registers the Play scrubber
  controls: HTMLElement;         // a row under the chart for the chart's own toggles (use ctx.button)
  button: (label: string, onClick: (b: HTMLButtonElement) => void, pressed?: boolean) => HTMLButtonElement;
  onEnter: (fn: () => void) => void; // run once when the chart scrolls into view (resting frame is drawn first)
};
export type Cleanup = void | (() => void);
export type ChartRender = (ctx: Ctx) => Cleanup;

export type Sound = {
  on: boolean;
  pop: (i?: number) => void;     // hover a mark
  tick: () => void;              // a slider or a step
  chime: () => void;             // a toggle, a reveal
  plink: (v?: number) => void;   // a physics bounce (v = speed)
  whoosh: () => void;            // a big transition
  play: (values: number[]) => void; // sonify a series as notes
  speak: (text: string) => void; // read aloud (speech synthesis)
};
