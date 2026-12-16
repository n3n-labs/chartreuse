// Chartreuse's contract. Every chart is a folder src/charts/<family>/<id>/ with three files:
//   meta.json  what it is, when to use it, its fields, motion, sound, and the data's source (ChartMeta below)
//   data.json  the example's real data, in the shape `meta.fields` describes
//   index.ts   `export default render` — draws into ctx.el with the helpers on ctx; returns an optional cleanup
// The catalogue, llms.txt, the .md pages and the JSON Schema are generated from meta.json files (scripts/catalog.ts).

// name and blurb: the docs' and MCP's labels. everyday and example: the words on the /charts Type filter, for people who
// don't know chart vocabulary.
export const FAMILIES = [
  { id: "compare", everyday: "Compare things", example: "e.g. sales by region", name: "Values per item", blurb: "A number for each item, and you want to see which is bigger and by how much." },
  { id: "parts", everyday: "Parts of a whole", example: "e.g. how my time splits", name: "Shares of a total", blurb: "Counts or percentages that add up to one whole." },
  { id: "time", everyday: "Change over time", example: "e.g. sales by month", name: "Values over time", blurb: "Years, months or dates, and you want the trend, the cycle or the change." },
  { id: "relationships", everyday: "Several scores per thing", example: "e.g. price and rating per phone", name: "Several measures per item", blurb: "Two or more numbers for each item, and you want to see how they move together." },
  { id: "spread", everyday: "How values spread", example: "e.g. everyone's commute time", name: "Many values of one measure", blurb: "Lots of readings, and you want the range, the typical value or the odds." },
  { id: "flow", everyday: "Flows and steps", example: "e.g. visitors to buyers", name: "Movement between stages", blurb: "Things going from one state, place or step to the next." },
  { id: "hierarchy", everyday: "Groups inside groups", example: "e.g. budget by team and project", name: "Groups within groups", blurb: "Categories that nest inside other categories." },
  { id: "maps", everyday: "On a map", example: "e.g. a value per country", name: "Values by place", blurb: "Each value belongs to a country, region or point on a map." },
  { id: "scale", everyday: "Huge or tiny numbers", example: "e.g. how big is a billion", name: "One very big or small number", blurb: "A size or amount to make people feel how big it is." },
  { id: "text", everyday: "Words and text", example: "e.g. the words in a speech", name: "Words and text", blurb: "Your data is words, quotes or sentences." },
] as const;
export type FamilyId = (typeof FAMILIES)[number]["id"];

export const RATIOS = ["16:9", "1:1", "4:5", "9:16"] as const;
export type Ratio = (typeof RATIOS)[number];
export type MobileFit = "works" | "adapts" | "desktop";
// what the reader can do with the chart beyond hover and Play (hover is not an interaction here): cards show an "Interactive" label
export const INTERACTIVE = ["slider", "guess", "filter", "drag", "zoom", "regroup", "sort", "expand", "scroll", "roll"] as const;
export type InteractiveKind = (typeof INTERACTIVE)[number];

// labels: what a chart feels like, at a glance (Neha, 14 Dec: "asmr, gravity, fun, motion, physics, interactive, mobile, hand drawn…").
// Browse filters by them; cards and chart pages show them. `own` labels are judged per chart in meta.json `labels` (1 to 3);
// the rest come from fields the chart already has, so they can't drift: mobile from `mobile`, interactive from `interactive`,
// pointers from a callout in `annotations`. Read them with labelsOf(meta).
export const LABELS = [
  { id: "mobile", name: "Mobile", blurb: "Reads on a 390px phone as drawn, or draws its own phone layout", own: false },
  { id: "interactive", name: "Interactive", blurb: "You drag, slide, sort, filter, zoom or guess (hover doesn't count)", own: false },
  { id: "motion", name: "Motion", blurb: "The movement is the story: a race, a replay, a run through time", own: true },
  { id: "physics", name: "Physics", blurb: "Marks move by simulated forces: bounce, springs, pull", own: true },
  { id: "gravity", name: "Gravity", blurb: "Things drop, pour or pile up into place", own: true },
  { id: "asmr", name: "ASMR", blurb: "Calm, tactile, satisfying to watch: pouring, stacking, stitching", own: true },
  { id: "fun", name: "Fun", blurb: "Playful and a little whimsical: games, creatures, invented worlds", own: true },
  { id: "hand-drawn", name: "Hand-drawn", blurb: "A sketched, inked or hand-lettered look", own: true },
  { id: "pointers", name: "Hand-drawn pointers", blurb: "A hand-drawn note, arrow or ring points at the key mark", own: false },
  { id: "data-art", name: "Data art", blurb: "Generative, made to be looked at as much as read", own: true },
  { id: "story", name: "Story", blurb: "Guides the reader: steps, scrolls, reveals, a headline", own: true },
  { id: "classic", name: "Classic", blurb: "A standard form readers already know, safe for a report", own: true },
] as const;
export type Label = (typeof LABELS)[number]["id"];
export type OwnLabel = Extract<(typeof LABELS)[number], { own: true }>["id"];
export function labelsOf(m: { mobile?: string; interactive?: readonly string[]; annotations?: readonly unknown[]; labels?: readonly string[] }): Label[] {
  const pointers = (m.annotations ?? []).some((a: any) => a?.type === "callout" || a?.kind === "callout" || a?.kind === "arrow");
  const on = new Set<string>(m.labels ?? []);
  if (m.mobile === "works" || m.mobile === "adapts") on.add("mobile");
  if (m.interactive?.length) on.add("interactive");
  if (pointers) on.add("pointers");
  return LABELS.filter((l) => on.has(l.id)).map((l) => l.id);
}

export type FieldType = "number" | "category" | "date" | "year" | "place" | "text" | "id";
export type NumberFormat = "percent" | "count" | "decimal" | "currency" | "compact";
// unit: how a number field reads to people ("%", "people", "USD", "°C", "orders"); every number field has one. format: how
// numbers print (fieldFmt in src/lib/fmt.ts). Both describe the example; a buyer's meta (or `render --unit/--format`) changes them.
// fixed: a position or identifier (latitude, rank, row index), not an amount: data in another unit doesn't rescale it.
// percentOnly: the chart only works for shares of a whole (0–100), so this field must stay format "percent".
// sign: what the chart can draw. "non-negative": sizes from zero (bars, areas, circles), so no values below zero and not all zeros;
// "positive": a log scale, so above zero; "any": below zero is drawn (a zero line, a signed axis). series: one of the keys the chart draws a series each for (any number, any names;
// the example's are just examples). `chartreuse render --data` refuses data that breaks it (cli/validate.mjs).
export type Field = { name: string; type: FieldType; description: string; unit?: string; format?: NumberFormat; fixed?: boolean; percentOnly?: boolean; sign?: "non-negative" | "positive" | "any"; series?: boolean; optional?: boolean; label?: string }; // optional: rows may leave it out; label: a series' name on the chart (render --label)

export type ChartMeta = {
  id: string;                    // kebab-case, unique, the folder name
  name: string;                  // "Dumbbell"
  family: FamilyId;
  soundSet?: "soft" | "bold" | "quiet"; // the chart's own default sound set, used when the page sets none (e.g. bar-race: bold)
  soundPicks?: Partial<Record<"appear" | "highlight" | "land" | "reveal" | "done", string>>; // the chart's own voice for a single moment (soundsynth.ts PICKS, e.g. done: "paper-roll")
  tier: "free";                  // every chart is free and MIT (Neha 2026-12-07: all open source, no paid tier)
  summary: string;               // answer-first: "Use a dumbbell to show one change per item: before and after."
  title: string;                 // the example's claim, sentence case: "Life expectancy rose in every region since 1950"
  subtitle: string;              // what is measured, unit
  howToRead: string;             // one sentence under the title: "Each line joins 1950 to 2023 for one region."
  useWhen: string[];
  avoidWhen: string[];
  fields: Field[];               // describes data.json
  shapes?: { when: string[]; fields: (Field & { optional?: boolean })[] }[]; // other input shapes it also takes (e.g. sankey's nodes/links), picked by their `when` keys
  interactions: string[];        // "hover a mark", "Play steps through years", "drag to zoom"
  interactive?: InteractiveKind[]; // the hands-on part, if any: "slider", "guess", "filter", "drag", "zoom", "regroup", "sort", "expand", "scroll", "roll"
  motion: string;                // what moves and why
  motionDir?: "across" | "up" | "scatter" | "end" | "roll" | "chord-a" | "chord-b" | "chord-c" | "none"; // how the entry moves, when the guess from its transitions is wrong (picks its sound)
  sound: string;                 // what sounds and when (sound is off until the viewer turns it on)
  tags: string[];
  labels?: OwnLabel[];           // 1 to 3 `own` LABELS (motion, physics, gravity, asmr, fun, hand-drawn, data-art, story, classic); labelsOf adds the rest
  source: { title: string; publisher: string; url: string; license: string; retrieved: string };
  note?: string;                 // caveat on the data
  reference?: { title: string; author: string; url: string }; // published work that inspired it (linked, never copied)
  eyebrow?: string;              // small tracked caps above the title ("The world online"); drawn by ctx.note.eyebrow
  // phones and video formats (docs/mobile.md; required in the catalogue): works = reads on a 390px phone as drawn; adapts = draws
  // its own phone layout; desktop = best on a wider screen. ratios: the formats it passes at; bestRatio: the one it suits most
  mobile?: MobileFit; mobileNote?: string; mobileChecked?: string; ratios?: Ratio[]; bestRatio?: Ratio;
  hints?: Record<string, unknown>; // the example's words and tuned settings (strings, numbers, lists, objects); charts read them with a neutral fallback and skip them when absent (users' data never gets them)
  needs?: string; // plain words on the data it needs and what it can't do ("needs a series; one number doesn't fit"), shown in the catalogue
  example?: { data: string; hints: string }; // stamped by the registry on installed copies: fingerprints of data.json and hints (src/lib/example.ts)
  physics?: import("./look").PhysicsKey[]; // physics charts: the settings it reads with ctx.physics (gravity, restitution, friction, drag, size, count, seed)
  // what the chart marks with ctx.note (entries with `kind`, for agents), and its add-ons (entries with `type`, drawn by the frame,
  // src/lib/addons.ts): one callout at the key data point, one coloured underline under the title's key word
  annotations?: ({ kind: "underline" | "highlight" | "badge" | "arrow" | "callout" | "eyebrow"; on: string } | import("./addons").Addon)[];
};

export type Detail = { label: string; value: string; note?: string } | null;

export type Ctx = {
  el: HTMLElement;               // draw inside this; it is already sized to the card's width
  data: any;                     // data.json
  meta: ChartMeta;
  width: number;                 // el's width in px at render time
  height?: number;               // the height the drawing may fill, when the host knows it (portrait video renders); fill it on phones (docs/mobile.md)
  reduced: boolean;              // prefers-reduced-motion: render the final state, no animation
  ink: (i: number) => string;    // categorical colour i, a CSS var string: 0-5 are c1-c6, 6 is c7 (c1 if the theme has six); then c1-c6 repeat
  line: (i: number) => string;   // ink i's line shade for strokes and small dots (strokes in ink(i) get it automatically)
  rest: string;                  // CSS var for resting marks (not highlighted)
  tokens: Record<string, string>;// resolved colours for canvas: ink0..ink6, line0..line6 (6: c7, else c1), fg, muted, grid, rest, surface, paper, fail
  fmt: (v: number, unit?: string) => string;
  svg: (w: number, h: number) => import("d3").Selection<SVGSVGElement, unknown, null, undefined>; // responsive viewBox svg appended to el
  canvas: (w: number, h: number) => { cv: HTMLCanvasElement; g: CanvasRenderingContext2D }; // hi-dpi canvas appended to el
  tip: { show: (html: string, e: Event) => void; say: (label: string, value: string, note: string | undefined, e: Event) => void; move: (e: Event) => void; hide: () => void };
  detail: (d: Detail) => void;   // the strip under the chart: the selected mark's label and value, large
  sound: Sound;
  play: (steps: number, onStep: (i: number) => void, labels?: string[]) => void; // registers the Play scrubber
  controls: HTMLElement;         // a row under the chart for the chart's own toggles (use ctx.button)
  button: (label: string, onClick: (b: HTMLButtonElement) => void, pressed?: boolean) => HTMLButtonElement;
  onEnter: (fn: () => void) => void; // run once when the chart scrolls into view (resting frame is drawn first)
  note: import("./annotate").Annotate;
  // where a data key's point is, in the chart's svg units, for add-on callouts (meta.annotations, a look's addons); charts that
  // bind() their marks need not call it: the marks are searched by label, then by value, then by row index
  anchor: (fn: import("./addons").AnchorFn) => void; // underline, highlight, badge, arrow, callout, eyebrow (src/lib/annotate.ts)
  // physics charts: the look's physics settings for the keys in meta.physics, the chart's own `defaults` for the rest
  // (gravity, size, count are multipliers, 1 = as drawn; rand is seeded by `seed`, so the same seed gives the same drop)
  physics: (defaults?: import("./look").PhysicsDefaults) => import("./look").PhysicsValues;
  // the look's feel: springiness 0-1 and hover (Calm, no hover, under reduced motion)
  feel: import("./feel").FeelValues;
};
export type Cleanup = void | (() => void);
export type ChartRender = (ctx: Ctx) => Cleanup;

export type Sound = {
  on: boolean;
  // roles (src/lib/soundsynth.ts): use these in new charts; the names below map onto them
  appear: (motion?: { dur?: number; at?: number; loud?: number[]; bright?: number[]; kind?: MotionKind; chord?: "a" | "b" | "c"; x?: number; vol?: number }) => void; // a chart or a group of marks comes in; with a motion (kit.motionSound) it lasts as long as the motion
  highlight: (i?: number) => void; // a mark is picked or hovered (i picks the note)
  step: () => void;              // one step of Play, a slider, a count-in
  land: (intensity?: number, where?: { x?: number; fill?: number; settle?: boolean }) => void; // something lands or collides (0..1: impact speed); x 0..1 places it in stereo, settle = comes to rest, fill = how full that spot is
  tap: (x?: number) => void;     // one small mark placed among many (waffle squares); x 0..1 across the chart
  roll: (amount: number, x?: number) => void; // things are moving: call each frame (throttled), amount 0..1 of them moving
  reveal: () => void;            // a hidden layer or an answer is shown
  done: () => void;              // the motion finished, or a toggle was set
  pop: (i?: number) => void;     // hover a mark
  tick: () => void;              // a slider or a step
  chime: () => void;             // a toggle, a reveal
  plink: (v?: number) => void;   // a physics bounce (v = speed)
  whoosh: () => void;            // a big transition
  play: (values: number[]) => void; // sonify a series as notes
  speak: (text: string) => void; // read aloud (speech synthesis)
};

/** the motion sound's kind: pen (a line drawn), sweep/across (left to right: rolling), up (rising: plucks climbing), scatter (marks popping in: loose plucks) */
export type MotionKind = "pen" | "sweep" | "across" | "up" | "scatter" | "end" | "roll" | "chord" | "chord-a" | "chord-b" | "chord-c";
