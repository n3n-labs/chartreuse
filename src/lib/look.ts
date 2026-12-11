// A look: everything about how a chart is shown, in one JSON shape (docs/look-format.md), set in the Studio (/studio) and
// used by `chartreuse render --look look.json` and mount(el, render, { meta, data, look }). It never edits a chart file:
//   - theme, tone, paper, pattern and mode are the page's attributes and theme file (src/lib/themeswitch.ts on the site,
//     the --theme/--tone/--paper/--pattern/--mode flags in a render);
//   - type, frame and annotations are CSS scoped to one frame (lookCss), with !important where a render's own page CSS or
//     a chart's inline style would otherwise win (weights, title sizes, show/hide);
//   - chart text sizes are a post-render pass (scaleText): every SVG text's own size, from the chart's inline style or the
//     stylesheet, is kept in data-cr-fs and multiplied from that, so re-applying never compounds and a redraw that sets a
//     new size is picked up as the new original.
// No runtime imports: Node (the CLI, the tests) loads this file as it is.

// ---------- add-ons (drawn by src/lib/addons.ts; checked here so Node can check a look without the DOM) ----------
export type Callout = { type: "callout"; at: string | number; text: string; ink?: number; style?: CalloutStyle }; // text may quote the mark: {label}, {value}
/** label: the note beside the mark (bars, lines, steps); arrow: a hand-drawn arrow from the note (a mark among others, with room round it); ring: the mark ringed, the note in the quietest corner (dense grids). Absent: chosen from the mark. */
export type CalloutStyle = "label" | "arrow" | "ring";
export const CALLOUT_STYLES: CalloutStyle[] = ["label", "arrow", "ring"];
export type Underline = { type: "underline"; words: string; in?: "title"; ink?: number; style?: "ink" | "underline" }; // ink: the words take the colour of the finding's mark; underline: a hand-drawn line; left out, ink when the marks are multicoloured, else underline
export type Addon = Callout | Underline;

const isAddon = (a: unknown): a is Addon => !!a && typeof a === "object" && ((a as Addon).type === "callout" || (a as Addon).type === "underline");
/** The add-ons in a meta.annotations list (entries with `type`; entries with `kind` only describe what the chart draws itself). */
export const addonsOf = (list: unknown): Addon[] => (Array.isArray(list) ? list.filter(isAddon) : []);

/** Check one list of add-ons (a look's, a render's): the problems, each with its path. */
export function checkAddons(v: unknown, path = "addons"): string[] {
  if (v === null) return [];
  if (!Array.isArray(v)) return [`${path}: is a list of add-ons (or null for the chart's own), not ${JSON.stringify(v)}`];
  if (v.length > 6) return [`${path}: at most 6 add-ons, not ${v.length}`];
  const e: string[] = [];
  v.forEach((a, i) => {
    const p = `${path}[${i}]`, o = a as Record<string, unknown>;
    if (!o || typeof o !== "object") { e.push(`${p}: is an object`); return; }
    if (o.ink != null && !(Number.isInteger(o.ink) && (o.ink as number) >= 0 && (o.ink as number) <= 5)) e.push(`${p}.ink: is a whole number 0-5 (a theme colour), not ${JSON.stringify(o.ink)}`);
    if (o.type === "callout") {
      if (!(typeof o.at === "string" && o.at.trim()) && !(Number.isInteger(o.at) && (o.at as number) >= 0)) e.push(`${p}.at: is a mark's label or a data key ("2024", "India") or a row index, not ${JSON.stringify(o.at)}`);
      if (!(typeof o.text === "string" && o.text.trim() && o.text.length <= 120)) e.push(`${p}.text: is the note, 1-120 characters`);
      if (o.style != null && !CALLOUT_STYLES.includes(o.style as CalloutStyle)) e.push(`${p}.style: is ${CALLOUT_STYLES.join(", ")} (or left out: chosen from the mark), not ${JSON.stringify(o.style)}`);
      for (const k of Object.keys(o)) if (!["type", "at", "text", "ink", "style"].includes(k)) e.push(`${p}.${k}: unknown key (a callout has at, text, ink, style)`);
    } else if (o.type === "underline") {
      if (!(typeof o.words === "string" && o.words.trim() && o.words.length <= 80)) e.push(`${p}.words: is the words of the title to underline, 1-80 characters`);
      if (o.in != null && o.in !== "title") e.push(`${p}.in: is "title"`);
      if (o.style != null && o.style !== "ink" && o.style !== "underline") e.push(`${p}.style: is "ink" (the words take a theme colour) or "underline" (a hand-drawn line), not ${JSON.stringify(o.style)}`);
      for (const k of Object.keys(o)) if (!["type", "words", "in", "ink", "style"].includes(k)) e.push(`${p}.${k}: unknown key (an underline has words, in, ink, style)`);
    } else e.push(`${p}.type: is "callout" or "underline", not ${JSON.stringify(o.type)}`);
  });
  return e;
}


export const LOOK_VERSION = 1;
export const TONES = ["soft", "bold"] as const;
export const MODES = ["dark", "light"] as const;
export const PAPERS = ["warm", "cream", "frost", "steel", "own"] as const;
export const PATTERNS = ["none", "page-dots", "card-dots", "graph"] as const;
export const SOUND_THEMES = ["auto", "quiet", "bold"] as const; // no soft set since 11 Dec: an old "soft" reads as quiet
// how loud the sound is (ambient: about -30 LUFS in a video, under a voice-over; soft -24; normal -18), and a volume on top
export const SOUND_LEVELS = ["ambient", "soft", "normal"] as const;
/** the chart's motion sound, chosen in the Studio (Neha, 11 Dec): auto is the chart's own (by how it moves) */
export const MOTION_SOUNDS = ["auto", "roll", "chord-a", "chord-b", "chord-c", "up", "scatter", "end", "none"] as const;
export type MotionSoundPick = (typeof MOTION_SOUNDS)[number];
export type SoundLevel = (typeof SOUND_LEVELS)[number];
export const WEIGHTS = [300, 400, 500, 600, 700, 800, 900] as const;

/** Google Fonts the Studio offers. `roles`: where each can be used. The first four are the tones' own (docs/theme-format.md). */
export const FONTS: { name: string; css: string; roles: ("display" | "body" | "hand")[] }[] = [
  { name: "Inter", css: "Inter:opsz,wght@14..32,300..900", roles: ["display", "body"] },
  { name: "Hanken Grotesk", css: "Hanken+Grotesk:wght@300..900", roles: ["display", "body"] },
  { name: "Geist", css: "Geist:wght@300..900", roles: ["display", "body"] },
  { name: "Shantell Sans", css: "Shantell+Sans:wght@300..800", roles: ["hand"] },
  { name: "Space Grotesk", css: "Space+Grotesk:wght@300..700", roles: ["display", "body"] },
  { name: "DM Sans", css: "DM+Sans:wght@300..900", roles: ["display", "body"] },
  { name: "Manrope", css: "Manrope:wght@300..800", roles: ["display", "body"] },
  { name: "Archivo", css: "Archivo:wght@300..900", roles: ["display", "body"] },
  { name: "IBM Plex Sans", css: "IBM+Plex+Sans:wght@300;400;500;600;700", roles: ["display", "body"] },
  { name: "Fraunces", css: "Fraunces:wght@300..900", roles: ["display"] },
  { name: "Playfair Display", css: "Playfair+Display:wght@400..900", roles: ["display"] },
  { name: "Source Serif 4", css: "Source+Serif+4:wght@300..900", roles: ["display", "body"] },
  { name: "Caveat", css: "Caveat:wght@400..700", roles: ["hand"] },
  { name: "Patrick Hand", css: "Patrick+Hand", roles: ["hand"] },
];
const FALLBACK = { display: "system-ui, sans-serif", body: "system-ui, sans-serif", hand: '"Comic Neue", "Segoe Print", cursive' };

/** Output size presets (WxH in pixels of the video or image). */
export const SIZES = [
  { id: "9:16", label: "9:16 phone", size: "1080x1920" },
  { id: "4:5", label: "4:5 portrait", size: "1080x1350" },
  { id: "1:1", label: "1:1 square", size: "1080x1080" },
  { id: "16:9", label: "16:9 landscape", size: "1920x1080" },
  { id: "5:2", label: "5:2 X Article cover", size: "1500x600" },
] as const;

export type Tone = (typeof TONES)[number];
export type Mode = (typeof MODES)[number];
export type Paper = (typeof PAPERS)[number];
export type Pattern = (typeof PATTERNS)[number];
export type SoundTheme = (typeof SOUND_THEMES)[number];
/** The Studio's Faster control (and `render --faster`): a multiplier on the video's speed. speed null: automatic, from the
 *  chart's Play steps so a video lands around 8-15 s (cli/estimate.mjs autoSpeed); a number replaces that base. */
export const FASTERS = [1, 1.5, 2, 3] as const;
export type Faster = (typeof FASTERS)[number];

export type Look = {
  v: 1;
  theme: string;               // a theme preset or file name: iroshizuku (default), ink, newsprint, mono, neon, nebula, sorbet, blueprint
  tone: Tone;
  paper: Paper;                // "own": the theme's own paper
  pattern: Pattern;
  mode: Mode;
  text: {
    title: number | null;      // px of the output image; null: the frame's default for the size
    subtitle: number | null;   // the how-to-read line, px of the output image
    labels: number;            // scale of labels, axis ticks and other chart text (1 = the chart's own size)
    values: number;            // scale of values (text.v)
    big: number;               // scale of display numbers (text.big)
    weights: { title: number | null; labels: number | null; values: number | null }; // 300-900; null: the theme's
    fonts: { display: string; body: string; hand: string };                         // a FONTS name, or "" for the tone's own
    eyebrowSpacing: number | null; // letter-spacing of the eyebrow, em; null: 0.18
  };
  frame: {
    size: string;              // "WxH" of the output, e.g. "1080x1920"
    padding: number | null;    // px of the output image; null: the default for the size
    radius: number;            // card corner radius, px of the output; > 0 sets the card on the paper with that margin
    title: boolean; howToRead: boolean; eyebrow: boolean;
    citation: boolean;         // only your own data can drop its credit; the example's source always stays
    legend: boolean;           // legends drawn with kit.legend (class cr-legend)
    detail: boolean;           // the detail strip under a chart on a web page (videos never show it)
    watermark: boolean;        // Studio preview of the "Made with Chartreuse" mark (renders carry it unless this is off or --no-mark)
  };
  motion: { speed: number | null; faster: Faster; sound: boolean; soundTheme: SoundTheme; soundLevel: SoundLevel; soundVolume: number; motionSound?: MotionSoundPick };
  annotations: boolean;        // underline, highlighter, badge, arrows, notes (the eyebrow has its own switch)
  physics: Physics;            // physics charts only (meta.physics lists the keys a chart reads); see PHYSICS below
  feel: Feel;                  // how marks move and react, on every chart; see FEEL below
  addons: Addon[] | null;      // callouts and title underlines (src/lib/addons.ts); null: the chart's own (meta.annotations), []: none
};

export const DEFAULT_LOOK: Look = {
  v: 1, theme: "iroshizuku", tone: "soft", paper: "warm", pattern: "none", mode: "dark",
  text: { title: null, subtitle: null, labels: 1, values: 1, big: 1, weights: { title: null, labels: null, values: null }, fonts: { display: "", body: "", hand: "" }, eyebrowSpacing: null },
  frame: { size: "1080x1920", padding: null, radius: 0, title: true, howToRead: true, eyebrow: true, citation: true, legend: true, detail: true, watermark: true },
  motion: { speed: null, faster: 1, sound: false, soundTheme: "auto", soundLevel: "ambient", soundVolume: 1, motionSound: "auto" },
  annotations: true,
  physics: { gravity: 1, restitution: null, friction: null, drag: null, size: 1, count: 1, seed: null },
  feel: { preset: "calm", springiness: 0, hover: true },
  addons: null,
};

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
export const defaultLook = () => clone(DEFAULT_LOOK);

// ---------- validation ----------

type Rule =
  | { t: "enum"; of: readonly (string | number)[] }
  | { t: "num"; min: number; max: number; nullable?: boolean; int?: boolean }
  | { t: "bool" } | { t: "gone" } | { t: "addons" } | { t: "font"; role: "display" | "body" | "hand" } | { t: "name" } | { t: "size" } | { t: "weight" } | { t: "one" };
const R = {
  enum: (of: readonly (string | number)[]): Rule => ({ t: "enum", of }),
  num: (min: number, max: number, nullable = false, int = false): Rule => ({ t: "num", min, max, nullable, int }),
  bool: { t: "bool" } as Rule,
};
const SCHEMA: Record<string, unknown> = {
  v: { t: "one" }, theme: { t: "name" }, tone: R.enum(TONES), paper: R.enum(PAPERS), pattern: R.enum(PATTERNS), mode: R.enum(MODES),
  text: {
    title: R.num(12, 240, true), subtitle: R.num(8, 120, true), labels: R.num(0.5, 3), values: R.num(0.5, 3), big: R.num(0.5, 3),
    weights: { title: { t: "weight" }, labels: { t: "weight" }, values: { t: "weight" } },
    fonts: { display: { t: "font", role: "display" }, body: { t: "font", role: "body" }, hand: { t: "font", role: "hand" } },
    eyebrowSpacing: R.num(0, 0.6, true),
  },
  frame: { size: { t: "size" }, padding: R.num(0, 400, true), radius: R.num(0, 200), title: R.bool, howToRead: R.bool, eyebrow: R.bool, citation: R.bool, legend: R.bool, detail: R.bool, watermark: R.bool },
  motion: { speed: R.num(0.25, 3, true), faster: R.enum(FASTERS), sound: R.bool, soundTheme: R.enum(SOUND_THEMES), soundLevel: R.enum(SOUND_LEVELS), soundVolume: R.num(0, 1), motionSound: R.enum(MOTION_SOUNDS) },
  annotations: R.bool,
  physics: { gravity: R.num(0.2, 3), restitution: R.num(0, 1, true), friction: R.num(0, 1, true), drag: R.num(0, 1, true), size: R.num(0.5, 2), count: R.num(0.25, 2), seed: R.num(0, 2147483647, true, true), spin: { t: "gone" }, trails: { t: "gone" } }, // spin, trails: retired (Toy box), read and dropped
  feel: { preset: R.enum(["calm", "lively"]), springiness: R.num(0, 1), hover: R.bool, wobble: { t: "gone" }, squash: { t: "gone" } }, // wobble, squash: retired
  addons: { t: "addons" },
};
const isRule = (x: unknown): x is Rule => !!x && typeof x === "object" && "t" in (x as object) && typeof (x as Rule).t === "string";
const near = (k: string, keys: string[]) => keys.find((x) => x.toLowerCase() === k.toLowerCase()) ?? keys.find((x) => x.toLowerCase().startsWith(k.toLowerCase().slice(0, 3)));

/** Parse a size "1080x1920" (also "1080×1920"): [w, h] or null. Both even, 200 to 4096. */
export function parseSize(s: unknown): [number, number] | null {
  const m = typeof s === "string" ? s.trim().match(/^(\d{3,4})\s*[x×]\s*(\d{3,4})$/i) : null; if (!m) return null;
  const w = +m[1], h = +m[2]; return w >= 200 && h >= 200 && w <= 4096 && h <= 4096 && w % 2 === 0 && h % 2 === 0 ? [w, h] : null;
}

function check(rule: Rule, v: unknown, path: string, errs: string[]): unknown {
  const bad = (want: string) => { errs.push(`${path}: ${want}, not ${JSON.stringify(v)}`); return undefined; };
  switch (rule.t) {
    case "gone": return undefined; // a retired key: accepted and dropped
    case "addons": { const e = checkAddons(v, path); errs.push(...e); return e.length ? undefined : v === null ? null : clone(v); }
    case "one": return v === 1 ? 1 : bad("is 1 (this format's version)");
    case "bool": return typeof v === "boolean" ? v : bad("is true or false");
    case "enum": return rule.of.includes(v as never) ? v : bad(`is one of ${rule.of.join(", ")}`);
    case "name": return typeof v === "string" && /^[\w.-]{1,60}$/.test(v) ? v.replace(/\.css$/, "") : bad("is a theme name like iroshizuku, ink or newsprint");
    case "size": return parseSize(v) ? (v as string).replace("×", "x").replace(/\s/g, "") : bad('is "WxH" in pixels, both even, 200 to 4096 (e.g. "1080x1920")');
    case "weight": return v === null || WEIGHTS.includes(v as never) ? v : bad(`is null or one of ${WEIGHTS.join(", ")}`);
    case "font": { if (v === "") return v; const f = FONTS.find((x) => x.name === v && x.roles.includes(rule.role));
      return f ? v : bad(`is "" (the tone's own) or one of ${FONTS.filter((x) => x.roles.includes(rule.role)).map((x) => x.name).join(", ")}`); }
    case "num": if (v === null && rule.nullable) return null;
      return typeof v === "number" && Number.isFinite(v) && v >= rule.min && v <= rule.max && (!rule.int || Number.isInteger(v)) ? v : bad(`is ${rule.int ? "a whole number" : "a number"} from ${rule.min} to ${rule.max}${rule.nullable ? " (or null for the default)" : ""}`);
  }
}
function walk(schema: Record<string, unknown>, input: unknown, out: Record<string, unknown>, path: string, errs: string[]) {
  if (!input || typeof input !== "object" || Array.isArray(input)) { errs.push(`${path || "look"}: is an object`); return; }
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    const p = path ? `${path}.${k}` : k, s = schema[k];
    if (s === undefined) { const n = near(k, Object.keys(schema)); errs.push(`${p}: unknown key${n ? ` (did you mean ${path ? `${path}.` : ""}${n}?)` : ""}`); continue; }
    if (isRule(s)) { const r = check(s, v, p, errs); if (r !== undefined) out[k] = r; }
    else walk(s as Record<string, unknown>, v, out[k] as Record<string, unknown>, p, errs);
  }
}

/** Check a look (any keys may be left out: they take the defaults). Returns the full look and every problem found; on a
 *  problem that key keeps its default. */
export function validateLook(input: unknown): { look: Look; errors: string[] } {
  const look = defaultLook(), errors: string[] = [];
  const toy = (input as { feel?: { preset?: unknown } } | null)?.feel?.preset === "toybox"; // the retired Toy box loads as Lively
  if (toy) { const i = input as { feel: Record<string, unknown>; physics?: Record<string, unknown> }; input = { ...i, feel: { preset: "lively", ...(typeof i.feel.hover === "boolean" ? { hover: i.feel.hover } : {}) } };
    if (i.physics) { const { restitution: _r, friction: _f, drag: _d, ...ph } = i.physics; (input as Record<string, unknown>).physics = ph; } }
  const mo = (input as { motion?: Record<string, unknown> } | null)?.motion; // the retired soft sound set loads as quiet (11 Dec)
  if (mo && mo.soundTheme === "soft") input = { ...(input as object), motion: { ...mo, soundTheme: "quiet" } };
  walk(SCHEMA, input, look as unknown as Record<string, unknown>, "", errors);
  // a look that names another theme but no paper keeps that theme's own background (the warm default is Iroshizuku's)
  const given = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  if (!("paper" in given) && look.theme !== DEFAULT_LOOK.theme) look.paper = "own";
  if (toy) setFeel(look, "lively");
  return { look, errors };
}
/** The look, defaults filled in; problems are dropped (use validateLook to see them). */
export const resolveLook = (input: unknown): Look => validateLook(input ?? {}).look;

// ---------- physics ----------
// One set of physics settings for every physics chart. A chart lists the keys it reads in meta.physics and reads them with
// ctx.physics(defaults); keys it doesn't list keep the chart's own value. gravity, size and count multiply the chart's own;
// restitution (bounciness), friction and drag are 0-1, null for the chart's own; seed is a whole number, null for the chart's
// own. The same seed gives the same result (renders run on a fixed clock), so a video can be made again.
export const PHYSICS_KEYS = ["gravity", "restitution", "friction", "drag", "size", "count", "seed"] as const;
export type PhysicsKey = (typeof PHYSICS_KEYS)[number];
export type Physics = { gravity: number; restitution: number | null; friction: number | null; drag: number | null; size: number; count: number; seed: number | null };
/** For the Studio and the docs: each key's label and range. `own`: null means the chart's own value. */
export const PHYSICS: Record<PhysicsKey, { label: string; min: number; max: number; step: number; unit: string; own?: boolean }> = {
  gravity: { label: "Gravity", min: 0.2, max: 3, step: 0.05, unit: "×" },
  restitution: { label: "Bounciness", min: 0, max: 1, step: 0.01, unit: "", own: true },
  friction: { label: "Friction", min: 0, max: 1, step: 0.01, unit: "", own: true },
  drag: { label: "Air drag", min: 0, max: 1, step: 0.01, unit: "", own: true },
  size: { label: "Ball size", min: 0.5, max: 2, step: 0.05, unit: "×" },
  count: { label: "Count", min: 0.25, max: 2, step: 0.05, unit: "×" },
  seed: { label: "Random seed", min: 0, max: 2147483647, step: 1, unit: "", own: true },
};
/** The values a chart starts from, for the keys with no neutral value (restitution, friction, drag, seed). */
export type PhysicsDefaults = { restitution?: number; friction?: number; drag?: number; seed?: number };
export type PhysicsValues = { gravity: number; restitution: number; friction: number; drag: number; size: number; count: number; seed: number; rand: () => number };
/** A small seeded random number generator: the same seed gives the same numbers. */
export const seeded = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);
/** What a chart reads: the settings for the keys it supports (`keys`, its meta.physics), its own defaults for the rest. */
export function resolvePhysics(p: Partial<Physics> | undefined, keys: readonly string[] | undefined, d: PhysicsDefaults = {}): PhysicsValues {
  const on = (k: PhysicsKey) => !!keys?.includes(k), v = (k: PhysicsKey, own: number): number => (on(k) && p?.[k] != null ? (p[k] as number) : own);
  const seed = v("seed", d.seed ?? 1);
  return { gravity: v("gravity", 1), restitution: v("restitution", d.restitution ?? 0.5), friction: v("friction", d.friction ?? 0.1), drag: v("drag", d.drag ?? 0.01),
    size: v("size", 1), count: v("count", 1), seed, rand: seeded(seed) };
}
/** `--physics key=value` flags (repeatable) on top of a look's physics. "own" (or "null") sets a 0-1 key or the seed back to the chart's own. */
export function physicsFlags(list: string[], base: Physics = DEFAULT_LOOK.physics): { physics: Physics; errors: string[] } {
  const raw: Record<string, unknown> = {}, errors: string[] = [];
  for (const s of list) { const m = String(s).match(/^\s*([\w-]+)\s*=\s*(.+?)\s*$/); if (!m) { errors.push(`--physics ${s}: use key=value, e.g. --physics gravity=2 (keys: ${PHYSICS_KEYS.join(", ")})`); continue; }
    const k = /^(bounciness|bounce)$/i.test(m[1]) ? "restitution" : m[1]; raw[k] = /^(own|null)$/i.test(m[2]) ? null : Number.isFinite(+m[2]) ? +m[2] : m[2]; }
  const out = clone(base); walk(SCHEMA.physics as Record<string, unknown>, raw, out as unknown as Record<string, unknown>, "physics", errors);
  return { physics: out, errors };
}

// ---------- feel ----------
// How marks move and react, on every chart (src/lib/feel.ts): springiness 0-1 (0 = the plain eases; above, entries, updates
// and highlights run on a spring that overshoots at most about 1.5% at 1) and hover (on by default: a hovered mark leans and
// swells a little and settles back). Calm (springiness 0) is the default; Lively (springiness 1) is turned on in the Studio.
// Reduced motion always gets Calm with no hover. Old looks with the retired "toybox" preset load as Lively; their wobble and
// squash are dropped.
export const FEELS = ["calm", "lively"] as const;
export type FeelName = (typeof FEELS)[number];
export type Feel = { preset: FeelName; springiness: number; hover: boolean };
export const FEEL: Record<FeelName, { label: string; feel: Feel; physics: Pick<Physics, "restitution" | "friction" | "drag"> }> = {
  calm: { label: "Calm", feel: { preset: "calm", springiness: 0, hover: true }, physics: { restitution: null, friction: null, drag: null } },
  lively: { label: "Lively", feel: { preset: "lively", springiness: 1, hover: true }, physics: { restitution: null, friction: null, drag: null } },
};
/** Set a look's feel to a preset, keeping its hover (the physics bounciness, friction and drag go back to the chart's own). */
export function setFeel(look: Look, name: FeelName) { look.feel = { ...clone(FEEL[name].feel), hover: look.feel.hover }; Object.assign(look.physics, FEEL[name].physics); return look; }

// ---------- links ----------

/** Only what differs from the default look (a short, readable look.json). */
export function lookDiff(look: Look, base: Look = DEFAULT_LOOK): Partial<Look> {
  const d = (a: any, b: any): any => {
    if (a && typeof a === "object" && !Array.isArray(a)) { const o: any = {}; for (const k of Object.keys(a)) { const x = d(a[k], b?.[k]); if (x !== undefined) o[k] = x; } return Object.keys(o).length ? o : undefined; }
    return a === b ? undefined : a;
  };
  const out: Partial<Look> = { v: 1, ...(d(look, base) ?? {}) };
  if (look.theme !== DEFAULT_LOOK.theme) out.paper = look.paper; // always written: a look without a paper follows its theme's own
  return out;
}
const b64 = { enc: (s: string) => { const bytes = new TextEncoder().encode(s); let bin = ""; bytes.forEach((c) => (bin += String.fromCharCode(c))); return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); },
  dec: (s: string) => { const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)); return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))); } };
/** For ?look=: base64url of the JSON of what differs from the default. */
export const encodeLook = (look: Look) => b64.enc(JSON.stringify(lookDiff(look)));
/** Reads ?look= (base64url, or plain JSON). */
export function decodeLook(s: string): { look: Look; errors: string[] } {
  let json: unknown;
  try { json = JSON.parse(s.trim().startsWith("{") ? s : b64.dec(s)); } catch { return { look: defaultLook(), errors: ["look: the link's look couldn't be read (not base64 JSON)"] }; }
  return validateLook(json);
}

// ---------- applying ----------

/** The frame defaults a render uses for a size (CSS px at 1.5 device pixels per CSS px; mirrors pageHtml in cli/render.mjs). */
export function videoDefaults(w: number, h: number) {
  const portrait = h > w, sq = h === w;
  return { title: portrait ? 34 : sq ? 28 : 30, subtitle: portrait ? 17 : 15, padding: portrait ? 40 : 32, gap: portrait ? 28 : 18 };
}
export const RENDER_DPR = 1.5;
/** Output pixels per CSS px in a render of W×H (mirrors dprFor in cli/render.mjs): portrait lays out at a phone's 390 CSS px. */
export const renderDpr = (W: number, H: number) => (H > W ? W / 390 : Math.min(RENDER_DPR, Math.max(1, H / 390))); // landscape: at least a phone's 390 CSS px of height (844x390 lays out like a phone turned sideways)

export type ApplyOpts = { dpr?: number; video?: boolean };
const q = (f: string) => `"${f}"`;
const px = (v: number, dpr: number) => `${+(v / dpr).toFixed(2)}px`;

/** The CSS for one frame, scoped to `sel`. Pure (the tests use it). */
export function lookCss(look: Look, sel: string, { dpr = 1, video = false }: ApplyOpts = {}): string {
  const t = look.text, f = look.frame, out: string[] = [], I = " !important";
  const vars: string[] = [];
  if (t.fonts.display) vars.push(`--f-display: ${q(t.fonts.display)}, ${FALLBACK.display}`);
  if (t.fonts.body) vars.push(`--f-body: ${q(t.fonts.body)}, ${FALLBACK.body}`);
  if (t.fonts.hand) vars.push(`--f-hand: ${q(t.fonts.hand)}, ${FALLBACK.hand}`);
  if (vars.length) out.push(`${sel} { ${vars.join("; ")}; }`);
  if (t.fonts.hand) out.push(`:root:not([data-tone="bold"]) ${sel} { --cr-note-font: ${q(t.fonts.hand)}, ${FALLBACK.hand}; }`);
  const title = [t.title != null && `font-size: ${px(t.title, dpr)}${I}`, t.weights.title != null && `font-weight: ${t.weights.title}${I}`].filter(Boolean);
  if (title.length) out.push(`${sel} .cr-title { ${title.join("; ")}; }`);
  if (t.subtitle != null) out.push(`${sel} .cr-sub { font-size: ${px(t.subtitle, dpr)}${I}; }`);
  if (t.eyebrowSpacing != null) out.push(`${sel} .cr-n-eyebrow, ${sel} svg text.cr-n-eye { letter-spacing: ${t.eyebrowSpacing}em${I}; }`);
  if (t.weights.labels != null) out.push(`${sel} .cr-viz svg text:not(.v):not(.big):not([class*="cr-n"]) { font-weight: ${t.weights.labels}${I}; }`);
  if (t.weights.values != null) out.push(`${sel} .cr-viz svg text.v, ${sel} .cr-viz svg text.big { font-weight: ${t.weights.values}${I}; }`);
  if (f.padding != null) { const p = px(f.padding, dpr); out.push(`${sel} { padding: ${p} ${p} ${video ? `calc(${p} + 22px)` : p}${I}; }`); }
  if (f.radius > 0) {
    out.push(`${sel} { border-radius: ${px(f.radius, dpr)}${I}; }`);
    if (video) out.push(`${sel} { inset: ${px(f.radius, dpr)}${I}; } *:has(> ${sel}) { background: var(--paper)${I}; }`,
      `${sel} ~ .cr-mark, ${sel} ~ .st-mark { right: calc(16px + ${px(f.radius, dpr)})${I}; bottom: calc(12px + ${px(f.radius, dpr)})${I}; }`); // the mark stays on the card
  }
  const hide = (s: string) => out.push(`${s.split(",").map((x) => `${sel} ${x.trim()}`).join(", ")} { display: none${I}; }`);
  if (!f.title) hide(".cr-title");
  if (!f.howToRead) hide(".cr-sub");
  if (!f.eyebrow) hide(".cr-n-eyebrow, svg text.cr-n-eye");
  if (!f.title && !f.howToRead && !f.eyebrow) hide(".cr-head");
  if (!f.citation) hide(".cr-cite");
  if (!f.legend) hide(".cr-legend");
  if (!f.detail) hide(".cr-detail");
  if (!look.annotations) hide(".cr-n");
  return out.join("\n");
}

/** The Google Fonts stylesheet for the look's chosen fonts, or "" when it uses the tones' own (already loaded). */
export function fontHref(look: Look): string {
  const names = [...new Set(Object.values(look.text.fonts).filter(Boolean))], fams = names.map((n) => FONTS.find((f) => f.name === n)?.css).filter(Boolean);
  return fams.length ? `https://fonts.googleapis.com/css2?${fams.map((c) => `family=${c}`).join("&")}&display=block` : "";
}
/** Puts the look's fonts on the page and resolves when they have loaded (or failed: system fonts then). */
export function loadLookFonts(look: Look): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  const href = fontHref(look); let link = document.getElementById("cr-look-fonts") as HTMLLinkElement | null;
  if (!href) return Promise.resolve();
  if (link?.getAttribute("href") === href) return document.fonts?.ready.then(() => {}) ?? Promise.resolve();
  if (!link) { link = document.createElement("link"); link.id = "cr-look-fonts"; link.rel = "stylesheet"; document.head.appendChild(link); }
  const l = link;
  return new Promise<void>((res) => { l.onload = l.onerror = () => res(); l.href = href; })
    .then(() => Promise.all([...new Set(Object.values(look.text.fonts).filter(Boolean))].flatMap((n) => [400, 700].map((w) => document.fonts.load(`${w} 24px "${n}"`).catch(() => [])))))
    .then(() => {});
}

// ----- the text-size pass -----

/** The minimum an element needs for the pass (an SVG text in the page, or a stand-in in the tests). */
export type TextEl = { style: { fontSize: string }; classList: { contains(c: string): boolean } & Iterable<string>; getAttribute(n: string): string | null; setAttribute(n: string, v: string): void; removeAttribute(n: string): void };
/** Which scale a text takes, by its class: big, v (values), annotations (never), else labels (labels, ticks, other text). */
export function textScale(el: TextEl, t: Look["text"]): number {
  if (el.classList.contains("big")) return t.big;
  if (el.classList.contains("v")) return t.values;
  for (const c of el.classList) if (c.startsWith("cr-n")) return 1;
  return t.labels;
}
const num = (s: string) => { const m = s.trim().match(/^(-?[\d.]+)(px|em|rem|%|pt)?$/); return m ? { n: +m[1], u: m[2] ?? "px" } : null; };
/** Scale one text from its own size. Its own size is the chart's inline font-size, else the stylesheet's (`computed`), kept in
 *  data-cr-fs; data-cr-fs-set holds what we wrote, so a chart that redraws with a new size is seen and taken as the new
 *  original. Returns true when it wrote. Never compounds: the size is always original × k. */
export function scaleTextEl(el: TextEl, k: number, computed: () => string): boolean {
  const cur = el.style.fontSize, set = el.getAttribute("data-cr-fs-set"), stored = el.getAttribute("data-cr-fs");
  const ours = stored != null && set != null && cur === set;
  const orig = ours ? stored! : cur || "";
  const inline = ours ? el.getAttribute("data-cr-fs-inline") === "1" : !!cur;
  if (k === 1) {
    if (!ours) { if (stored != null) { el.removeAttribute("data-cr-fs"); el.removeAttribute("data-cr-fs-set"); el.removeAttribute("data-cr-fs-inline"); } return false; }
    el.style.fontSize = inline ? orig : ""; el.removeAttribute("data-cr-fs"); el.removeAttribute("data-cr-fs-set"); el.removeAttribute("data-cr-fs-inline"); return true;
  }
  const base = orig || computed(), p = num(base); if (!p) return false;
  const next = `${+(p.n * k).toFixed(3)}${p.u}`;
  if (ours && cur === next) return false;
  el.setAttribute("data-cr-fs", base); el.setAttribute("data-cr-fs-inline", inline ? "1" : "0");
  el.style.fontSize = next; el.setAttribute("data-cr-fs-set", el.style.fontSize);
  return true;
}
/** Run the pass over every SVG text in `root` (texts, and tspans that set their own size). */
export function scaleText(root: Element, t: Look["text"]) {
  root.querySelectorAll(".cr-viz svg text, .cr-viz svg tspan").forEach((n) => {
    const el = n as unknown as SVGTextElement;
    if (el.tagName.toLowerCase() === "tspan" && !el.style.fontSize) return;
    scaleTextEl(el as unknown as TextEl, textScale(el as unknown as TextEl, t), () => getComputedStyle(el).fontSize);
  });
}

/** The sound set is part of the look: the one picked, else the look's own tone (the ink theme: quiet). A chart's own
 *  default (meta.soundSet) never overrides a look, so one look sounds the same on every chart (2026-12-03). */
export const lookSoundSet = (look: Look): "bold" | "quiet" =>
  look.motion.soundTheme === "bold" ? "bold" : look.motion.soundTheme !== "auto" ? "quiet" : look.theme === "ink" ? "quiet" : look.tone === "bold" ? "bold" : "quiet";

let uid = 0;
export type LookHandle = { update: (look: Look | object) => void; scan: () => void; stop: () => void; look: () => Look };
/** Apply a look to a chart frame (the element mount() draws into, class cr-frame). Re-applies text sizes whenever the chart
 *  redraws. `dpr`: output pixels per CSS px (1.5 in a render and the Studio; 1 on a web page, where look px are CSS px). */
export function applyLook(frame: HTMLElement, input: Look | object, opts: ApplyOpts = {}): LookHandle {
  let look = resolveLook(input);
  const id = String(++uid), sel = `.cr-frame[data-look="${id}"]`;
  frame.dataset.look = id;
  const style = document.createElement("style"); style.id = `cr-look-${id}`; document.head.appendChild(style);
  const root = document.documentElement;
  const put = () => {
    style.textContent = lookCss(look, sel, opts);
    root.style.setProperty("--sound-theme", lookSoundSet(look));
    frame.dataset.motionSound = look.motion.motionSound ?? "auto"; // read by ctx.ts when the entry's motion sound plays
    loadLookFonts(look);
    scaleText(frame, look.text);
  };
  // only what changed: added drawings, and texts whose style or class changed (a fading row doesn't rescan the chart)
  const one = (n: Element) => { const el = n as unknown as TextEl & SVGElement; if (!n.closest(".cr-viz svg")) return;
    if (n.tagName.toLowerCase() === "tspan" && !(el as SVGElement).style.fontSize) return;
    scaleTextEl(el, textScale(el, look.text), () => getComputedStyle(n).fontSize); };
  const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === "childList") m.addedNodes.forEach((n) => { if (!(n instanceof Element)) return; if (/^(text|tspan)$/i.test(n.tagName)) one(n); n.querySelectorAll("text, tspan").forEach(one); });
      else if (m.target instanceof Element && /^(text|tspan)$/i.test(m.target.tagName)) one(m.target);
    }
  });
  mo?.observe(frame, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "class"] });
  put();
  return {
    update(next: Look | object) { look = resolveLook(next); put(); },
    scan: () => scaleText(frame, look.text),
    stop() { mo?.disconnect(); style.remove(); if (frame.dataset.look === id) { delete frame.dataset.look; root.style.removeProperty("--sound-theme"); } },
    look: () => look,
  };
}

/** Narrow a chart until it fits the frame's height (what a render does: charts scale with their width). */
export function fitToFrame(el: HTMLElement) {
  const viz = el.querySelector(".cr-viz") as HTMLElement | null, head = el.querySelector(".cr-head") as HTMLElement | null; if (!viz) return 1;
  viz.style.width = "";
  // a wide strip lays the title out beside the drawing (a grid), so it takes no height from it (cli/render.mjs sideCss)
  const cs = getComputedStyle(el), side = cs.display === "grid", headH = head && !side && getComputedStyle(head).display !== "none" ? head.offsetHeight + parseFloat(cs.rowGap || "0") : 0;
  const avail = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - headH;
  const full = viz.clientWidth; let k = 1;
  for (let i = 0; i < 4 && viz.scrollHeight > avail + 1; i++) { k *= avail / viz.scrollHeight; viz.style.width = Math.floor(full * k) + "px"; }
  // HTML text only grows taller when narrowed: if narrowing didn't fit it, scale it down whole (as the render does)
  viz.style.zoom = ""; if (viz.scrollHeight > avail + 1) { viz.style.width = ""; k = Math.max(0.45, avail / viz.scrollHeight); viz.style.zoom = String(k); }
  return k;
}

/** The look's site flags, as a render takes them (for a command line). */
export function renderFlags(look: Look): string[] {
  const o: string[] = [];
  if (look.theme !== "iroshizuku") o.push(`--theme ${look.theme}`);
  if (look.tone !== "soft") o.push(`--tone ${look.tone}`);
  if (look.paper !== "own" && look.paper !== "warm") o.push(`--paper ${look.paper}`);
  if (look.pattern !== "none") o.push(`--pattern ${look.pattern}`);
  if (look.mode !== "dark") o.push(`--mode ${look.mode}`);
  return o;
}
