import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CHARTS, byId, loadChart } from "../lib/registry";
import { FAMILIES, type ChartMeta } from "../lib/types";
import { mount } from "../lib/mount";
import { applyLook, decodeLook, defaultLook, encodeLook, fitToFrame, lookDiff, parseSize, resolveLook,
  DEFAULT_LOOK, FASTERS, FONTS, renderDpr, SIZES, SOUND_THEMES, WEIGHTS, type Look, type LookHandle } from "../lib/look";
import { PHYSICS, type PhysicsKey, type PhysicsValues } from "../lib/look";
import { SOUND_LEVELS, MOTION_SOUNDS, lookSoundSet, type MotionSoundPick } from "../lib/look";
import { FEEL, FEELS, setFeel, type FeelName } from "../lib/look";
import { autoSpeed, effectiveSpeed, estimate, sizeWarning, videoSeconds } from "../../cli/estimate.mjs";
import { applyFix, decodeText, extractTable, parseRows, toCsv, type Fix, type Parsed } from "../lib/rows";
import { track } from "../lib/track";
import { suggestionsFor, type Suggestion } from "../lib/suggest";
import { ownLabels } from "../lib/ownlabels";
import { PRESETS, getLook as getSiteLook, setLook as setSiteLook } from "../lib/themeswitch";
import { PAPERS } from "../lib/themegen";
import * as soundLib from "../lib/sound";
const MOTION_SOUND_LABEL: Record<string, string> = { auto: "Auto (by how it moves)", roll: "Rolling", "chord-a": "Chord A · walking plucks", "chord-b": "Chord B · plucked pairs", "chord-c": "Chord C · three soft strums", up: "Rising plucks", scatter: "Scattered plucks", end: "One end pluck", none: "None" };
const MOTION_SOUND_HINT: Record<string, string> = { auto: "", roll: "Flows and textures", "chord-a": "Left to right", "chord-b": "Left to right", "chord-c": "Round charts", up: "Growing upwards", scatter: "Popping in", end: "Several series", none: "" };
import { Select as Pick, type SelectOption } from "../components/Select";
import { addonsOf, markFor, markLabels, type Addon } from "../lib/addons";
import "./studio.css";
import { ThemeStudio } from "../components/ThemeStudio";
import { PRELAUNCH } from "../lib/launch";
import type { EmbedState } from "./Embed";

const { sound } = soundLib;
const KEY = "cr.studio.look", TAB_KEY = "cr.studio.tab";
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
// your rows from a file: read in the browser, at most 2 MB
const FILE_MAX = 2 * 1024 * 1024, FILE_EXT = /\.(csv|tsv|json|md|markdown|txt)$/i;
const FILE_ACCEPT = ".csv,.tsv,.json,.md,.markdown,.txt,text/csv,text/tab-separated-values,application/json,text/markdown,text/plain";
const isFileDrag = (e: React.DragEvent) => e.dataTransfer.types.includes("Files");
const RM = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// Presets: a size and type that read well there. They keep the theme, tone, paper, pattern and mode.
const STUDIO_PRESETS: { name: string; set: (l: Look) => void }[] = [
  { name: "Phone video", set: (l) => { l.frame.size = "1080x1920"; Object.assign(l.text, { title: 66, subtitle: 30, labels: 1.3, values: 1.3, big: 1.2 }); l.text.weights = { title: 800, labels: 500, values: 600 }; l.frame.padding = null; l.frame.howToRead = true; } },
  { name: "Square post", set: (l) => { l.frame.size = "1080x1080"; Object.assign(l.text, { title: 52, subtitle: 26, labels: 1.15, values: 1.15, big: 1.1 }); l.text.weights = { title: 800, labels: null, values: 600 }; l.frame.padding = null; l.frame.howToRead = true; } },
  { name: "Landscape slide", set: (l) => { l.frame.size = "1920x1080"; Object.assign(l.text, { title: 58, subtitle: 28, labels: 1.1, values: 1.1, big: 1.1 }); l.text.weights = { title: 700, labels: null, values: null }; l.frame.padding = 72; l.frame.howToRead = true; } },
  { name: "X Article cover", set: (l) => { l.frame.size = "1500x600"; Object.assign(l.text, { title: 46, subtitle: null, labels: 1, values: 1, big: 1 }); l.text.weights = { title: 800, labels: null, values: null }; l.frame.padding = 40; l.frame.howToRead = false; } },
];
// Patterns: "page-dots" and "card-dots" are the same in a frame (a video has no page around the card), so the Studio offers
// one "Dot grid"; an old look with page-dots shows as it. Each option has a tiny preview of the real pattern.
const PATTERN_OPTS: SelectOption[] = [
  { value: "none", label: "Plain", hint: "No pattern on the card", preview: <i className="st-pat" /> },
  { value: "card-dots", label: "Dot grid", hint: "Fine dots, like dotted notebook paper", preview: <i className="st-pat st-pat-dots" /> },
  { value: "graph", label: "Graph paper", hint: "A faint squared grid", preview: <i className="st-pat st-pat-graph" /> },
];
const MOB = { works: "Works on mobile", adapts: "Adapts to mobile", desktop: "Best on a wider screen" } as const;
const TABS = [["look", "Look"], ["theme", "Theme"], ["type", "Type"], ["frame", "Frame"], ["motion", "Speed"], ["sound", "Sound"], ["physics", "Physics"], ["annotations", "Notes"], ["data", "Data"], ["export", "Export"]] as const;
// the settings in four groups (the top row); a group with more than one page shows them in a second row
const GROUPS: { id: string; label: string; tabs: string[] }[] = [
  { id: "style", label: "Style", tabs: ["look", "theme", "type", "frame"] }, { id: "motion", label: "Motion", tabs: ["motion", "sound", "physics"] },
  { id: "content", label: "Content", tabs: ["annotations", "data"] }, { id: "export", label: "Export", tabs: ["export"] }];
type Tab = (typeof TABS)[number][0];

// ---------- a time warp for the preview's speed: d3 timers, timeouts and intervals run at `speed` ----------
const warp = (() => {
  if (typeof window === "undefined") return { set: (_: number) => {}, off: () => {} };
  const real = { now: performance.now.bind(performance), st: window.setTimeout.bind(window), si: window.setInterval.bind(window) };
  let speed = 1, on = false, v0 = 0, r0 = 0;
  const now = () => v0 + (real.now() - r0) * speed;
  return {
    set(s: number) {
      if (!on) { if (s === 1) return; on = true; v0 = r0 = real.now(); performance.now = now;
        window.setTimeout = ((f: TimerHandler, ms?: number, ...a: unknown[]) => real.st(f, (ms || 0) / speed, ...a)) as typeof setTimeout;
        window.setInterval = ((f: TimerHandler, ms?: number, ...a: unknown[]) => real.si(f, (ms || 0) / speed, ...a)) as typeof setInterval; }
      else { v0 = now(); r0 = real.now(); }
      speed = s;
    },
    off() { if (!on) return; on = false; speed = 1; performance.now = real.now; window.setTimeout = real.st; window.setInterval = real.si; },
  };
})();

// The frame a render draws for a size (mirrors pageHtml's blank-space rule in cli/render.mjs, at the render's 1.5 DPR):
// content from the top, outer padding 4.5% of the shorter side, the footer pinned to the bottom, the drawing gets the rest.
// Portrait: the title starts at 5.56% of the width and shrinks to fit 2 lines, down to 4.07%.
export function frameDefaults(w: number, h: number) {
  const portrait = h > w, sq = h === w, pp = +(0.045 * Math.min(w, h)).toFixed(2);
  // side: a strip at least 1.9 times as wide as tall puts the title in a left column (cli/render.mjs SIDE)
  return { portrait, side: !portrait && w / h >= 1.9, pp, title: portrait ? +(w * 0.0556).toFixed(2) : sq ? 28 : 30, titleMin: +(w * 0.0407).toFixed(2), subtitle: 12, gap: 18, padBottom: pp + (portrait ? 56 : 26) };
}

function initialLook(q: URLSearchParams): { look: Look; errors: string[] } {
  const s = q.get("look"); if (s) return decodeLook(s);
  try { const saved = localStorage.getItem(KEY); if (saved) return { look: resolveLook(JSON.parse(saved)), errors: [] }; } catch {}
  return { look: defaultLook(), errors: [] };
}

export function Studio() {
  const { id = "dumbbell" } = useParams(); const meta = byId.get(id); const nav = useNavigate();
  const [q, setQ] = useSearchParams();
  const finding = q.get("tab") === "data";
  const [boot] = useState(() => initialLook(q));
  const [hist, setHist] = useState({ stack: [boot.look], i: 0 }); const last = useRef({ key: "", at: 0 });
  const look = hist.stack[hist.i];
  const [nonce, setNonce] = useState(0);
  // Preview on: the video frame, or the chart as a web page on an iPhone (turned either way) or a MacBook
  // remembered for this tab (a reload keeps it)
  const [device, setDevice] = useState<Screen>(() => { try { const v = sessionStorage.getItem("cr.studio.screen"); return v === "iphone" || v === "mac" ? v : "video"; } catch { return "video"; } });
  const [turned, setTurned] = useState(() => { try { return sessionStorage.getItem("cr.studio.turned") === "1"; } catch { return false; } });
  useEffect(() => { try { sessionStorage.setItem("cr.studio.screen", device); sessionStorage.setItem("cr.studio.turned", turned ? "1" : "0"); } catch {} }, [device, turned]);
  const [paste, setPaste] = useState(""), [fileNote, setFileNote] = useState<{ text: string; bad?: boolean } | null>(null), [over, setOver] = useState(false), fileRef = useRef<HTMLInputElement>(null), pasteRef = useRef<HTMLTextAreaElement>(null), [ownRows, setOwnRows] = useState(0), [parsed, setParsed] = useState<Parsed | null>(null), [mine, setMine] = useState<unknown>(null), [credit, setCredit] = useState("");
  // your rows' column names (the chart's key -> yours), for the title, units and axis words drawn with them (src/lib/ownlabels.ts)
  const [cols, setCols] = useState<Record<string, string> | null>(null);
  // charts that fit your rows (src/lib/suggest.ts): worked out in this browser after each "Use these rows", newest wins
  const [sugg, setSugg] = useState<{ about: string; list: Suggestion[] } | "busy" | null>(null), suggRun = useRef(0);
  // another chart (the picker or a suggestion) keeps your rows: they're checked again for it once it's open
  useEffect(() => () => { suggRun.current++; }, [id]);
  const recheck = useRef<(() => void) | null>(null), shownId = useRef(id);
  useEffect(() => { if (shownId.current === id) return; shownId.current = id; recheck.current?.(); }, [id]);
  const [format, setFormat] = useState<"mp4" | "gif" | "png">(() => (q.get("format") === "png" ? "png" : q.get("format") === "gif" ? "gif" : "mp4")); // ?format=png: the preview shows the resting chart
  const [said, setSaid] = useState("");
  const [own_, setOwn] = useState<PhysicsValues | null>(null); // the chart's own physics values, shown as "auto"
  const [steps, setSteps] = useState(0); // the chart's Play steps (from the preview), for the speed and the length
  const [tab, setTabRaw] = useState<Tab>(() => { if (finding) return "data"; if (q.get("tab") === "export") return "export"; try { const t = localStorage.getItem(TAB_KEY) as Tab | null; if (t && TABS.some(([k]) => k === t)) return t; } catch {} return "look"; });
  const setTab = (t: Tab) => { setTabRaw(t); try { localStorage.setItem(TAB_KEY, t); } catch {} };

  // every change goes through here: one undo step per change, slider drags coalesce into one
  const commit = (next: Look, key = "") => {
    const n = resolveLook(next), t = Date.now(), merge = key && key === last.current.key && t - last.current.at < 700;
    last.current = { key, at: t };
    setHist((h) => { const stack = h.stack.slice(0, h.i + (merge ? 0 : 1)); stack.push(n); return { stack: stack.slice(-100), i: Math.min(stack.length, 100) - 1 }; });
  };
  const edit = (fn: (l: Look) => void, key = "") => { const n = clone(look); fn(n); commit(n, key); };
  const undo = () => setHist((h) => ({ ...h, i: Math.max(0, h.i - 1) })), redo = () => setHist((h) => ({ ...h, i: Math.min(h.stack.length - 1, h.i + 1) }));

  // the look lives in the link and in this browser
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(lookDiff(look))); } catch {}
    const t = setTimeout(() => { const s = encodeLook(look), base = encodeLook(DEFAULT_LOOK);
      setQ((p) => { const n = new URLSearchParams(p); if (s === base) n.delete("look"); else n.set("look", s); return n; }, { replace: true }); }, 250);
    return () => clearTimeout(t);
  }, [look]); // eslint-disable-line react-hooks/exhaustive-deps

  // the site's theme, tone, paper, pattern and mode follow the look while the Studio is open, and come back after
  useEffect(() => { const site = getSiteLook(), mode = document.documentElement.dataset.theme;
    return () => { setSiteLook(site); if (mode) document.documentElement.dataset.theme = mode; else delete document.documentElement.dataset.theme; warp.off(); }; }, []);
  useEffect(() => {
    setSiteLook({ preset: PRESETS.includes(look.theme) ? look.theme : "iroshizuku", tone: look.tone, paper: look.paper === "own" ? "" : look.paper, pattern: look.pattern === "page-dots" ? "card-dots" : look.pattern });
    document.documentElement.dataset.theme = look.mode;
  }, [look.theme, look.tone, look.paper, look.pattern, look.mode]);
  // the preview runs at the video's speed: automatic from the Play steps (a video lands around 8-15 s), times Faster
  const speed = effectiveSpeed({ steps, speed: look.motion.speed, faster: look.motion.faster });
  useEffect(() => { warp.set(speed); (window as any).__crSoundSpeed = speed; return () => { (window as any).__crSoundSpeed = 1; }; }, [speed]); // sounds throttle in real time at any speed

  // keyboard: undo / redo (not while typing in a field)
  useEffect(() => { const on = (e: KeyboardEvent) => { if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      const t = e.target as HTMLElement; if (t.closest("textarea, input[type=text], input[type=number]")) return; e.preventDefault(); e.shiftKey ? redo() : undo(); };
    addEventListener("keydown", on); return () => removeEventListener("keydown", on); }, []);
  // a file dropped beside the rows box must not open in the tab (and leave the Studio) while the Data page is shown
  useEffect(() => { if (tab !== "data") return; const stop = (e: DragEvent) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); };
    addEventListener("dragover", stop); addEventListener("drop", stop); return () => { removeEventListener("dragover", stop); removeEventListener("drop", stop); }; }, [tab]);
  // sticky parts sit under the site's bar, whatever its height (it wraps on phones)
  const mainRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => { const bar = document.querySelector<HTMLElement>(".cr-top"), m = mainRef.current; if (!m) return;
    const on = () => m.style.setProperty("--st-top", `${bar && getComputedStyle(bar).position === "sticky" ? bar.offsetHeight : 0}px`);
    on(); const ro = bar ? new ResizeObserver(on) : null; if (bar) ro!.observe(bar); return () => ro?.disconnect(); }, [!!meta]);
  // phones: while a field in the settings has focus, the sticky chart lets go, so it and the keyboard never cover the field
  useEffect(() => { const m = mainRef.current; if (!m) return; const field = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest(".st-panel") && t.matches("textarea, input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=file])");
    const on = (e: FocusEvent) => { if (field(e.target)) m.classList.add("is-typing"); }, off = (e: FocusEvent) => { if (field(e.target)) m.classList.remove("is-typing"); };
    m.addEventListener("focusin", on); m.addEventListener("focusout", off); return () => { m.removeEventListener("focusin", on); m.removeEventListener("focusout", off); m.classList.remove("is-typing"); }; }, [!!meta]);
  // live playback follows the look's level and volume (ambient by default)
  useEffect(() => { const w = window as any; w.__crSoundLevel = look.motion.soundLevel; w.__crSoundVolume = look.motion.soundVolume; return () => { delete w.__crSoundLevel; delete w.__crSoundVolume; }; }, [look.motion.soundLevel, look.motion.soundVolume]);

  if (!meta) return <main className="wrap page-h"><h1>No chart called "{id}"</h1><p><Link to="/studio/dumbbell">Open the Studio with the dumbbell</Link></p></main>;

  const [W, H] = parseSize(look.frame.size) ?? [1080, 1920];
  const flash = (s: string) => { setSaid(s); setTimeout(() => setSaid(""), 1800); };
  const copy = async (text: string, what: string) => {
    try { await navigator.clipboard.writeText(text); }
    catch { flash("Couldn't copy: select the text instead"); return; }
    flash(`${what} copied`);
    track("studio.copied", { chart_id: meta.id, format, item: what });
  };
  const download = (name: string, text: string, type: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); flash(`${name} downloaded`); };
  const lookJson = JSON.stringify(lookDiff(look), null, 2);
  const ownTitle = mine && cols ? ownLabels(meta, mine, cols).title : "";
  const cmd = `npx chartreuse@0.1.6 render ${meta.id} --look look.json${mine ? " --data rows.csv" : ""}${mine && ownTitle ? ` --title "${ownTitle.replace(/"/g, "'")}"` : ""}${mine && credit.trim() ? ` --source "${credit.trim().replace(/"/g, "'")}"` : ""} --format ${format} --size ${W}x${H}`;
  const rowsCsv = Array.isArray(mine) ? toCsv(mine as Record<string, unknown>[]) : mine ? JSON.stringify(mine) : "";
  const prompt = `Render the Chartreuse chart "${meta.id}" (${meta.name}) as a ${W}×${H} ${format.toUpperCase()} with this look. In the project that has Chartreuse (\`npx chartreuse@0.1.6 add ${meta.id}\` adds the chart and its core, including chartreuse/lib/look.ts), save the look JSON below as look.json${mine ? `, save the rows below as rows.${Array.isArray(mine) ? "csv" : "json"} (and use that name after --data)` : ""}, then run \`${cmd}\` and report the file it wrote. Flags given on the command line override the look; the look's format is documented in docs/look-format.md, and \`chartreuse render --help\` lists the flags. look.json:\n${JSON.stringify(lookDiff(look))}${mine ? `\nrows:\n${rowsCsv}` : ""}`;
  const own = !!mine;
  // your rows never get the example's words or tuned settings (meta.hints), as with render --data: the title, units and axis
  // words come from your columns instead (src/lib/ownlabels.ts), and the example's underline and callouts go
  const labels = useMemo(() => (mine ? ownLabels(meta, mine, cols) : null), [meta, mine, cols]);
  const ownMeta = useMemo(() => ({ ...meta, ...labels }), [meta, labels]);
  const seconds = videoSeconds({ steps, speed }), base = look.motion.speed ?? autoSpeed({ steps });
  const sizeWarn = format === "png" ? null : sizeWarning(estimate({ format, W, H, seconds }), format);

  // check the rows in the box (or `text`) and draw them; a check that throws still says what went wrong
  // `drop`: rows that don't fit this chart stop showing (after a switch of chart; while editing, the last good rows stay)
  const usePaste = async (text = paste, note: { text: string; bad?: boolean } | null = null, drop = false, discover = false) => {
    const run = ++suggRun.current;
    setFileNote(note);
    let p: Parsed; try { const m = await loadChart(meta.id); p = parseRows(text, meta, m?.data); }
    catch (e) { const t = `Couldn't read these rows: ${(e as Error)?.message ?? e}`; p = { data: null, rows: 0, format: "csv", errors: [t], warnings: [], issues: [{ text: t }] }; }
    if (run !== suggRun.current) return;
    setParsed(p); if (!p.errors.length) { setMine(p.data); setCols(p.columns ?? null); setOwnRows(p.rows); setNonce((n) => n + 1); } else if (drop) { setMine(null); setCols(null); setNonce((n) => n + 1); }
    setSugg("busy");
    try {
      const matches = await suggestionsFor(text, CHARTS, async cid => (await loadChart(cid))?.data, meta.id, finding ? 3 : undefined);
      if (run !== suggRun.current) return;
      setSugg(matches);
      if (discover) track("studio.recommendations_shown", { chart_id: meta.id, result_count: matches?.list.length ?? 0, current_fits: !p.errors.length });
    } catch { if (run === suggRun.current) setSugg(null); }
  };
  recheck.current = () => { if (paste.trim() && (mine || parsed)) usePaste(paste, null, true); };
  const openSuggestion = (x: Suggestion) => {
    if (finding) mainRef.current?.querySelector(".st-preview")?.scrollIntoView({ block: "center" });
    track("studio.recommendation_opened", { chart_id: x.id, where: finding ? "hero" : "studio" }); nav(`/studio/${x.id}${location.search}`); flash(`Opened the ${x.name} with your rows`); };
  // a file is read here, in the browser (nothing is uploaded): its text goes in the box, then the same check as a paste
  const readFile = (f: File | undefined) => { if (!f) return; const bad = (text: string) => setFileNote({ text, bad: true });
    if (!FILE_EXT.test(f.name)) return bad(`"${f.name}" isn't a data file. Use .csv, .tsv, .json, .md or .txt.`);
    if (f.size > FILE_MAX) return bad(`"${f.name}" is ${(f.size / 1048576).toFixed(1)} MB; the limit is 2 MB.`);
    const r = new FileReader();
    r.onerror = () => bad(`Couldn't read "${f.name}".`);
    r.onload = () => { let text = decodeText(r.result as ArrayBuffer), note = `Read ${f.name}.`;
      if (text == null) return bad(`"${f.name}" isn't plain text. Save it as UTF-8 text (CSV, for example) and try again.`);
      if (/\.(md|markdown|txt)$/i.test(f.name)) { const t = extractTable(text, meta);
        if (t) { text = t.text + "\n"; note = `Read ${f.name}${t.count > 1 ? `: table ${t.index + 1} of ${t.count}, the one whose columns match best` : ""}.`; }
        else if (/\.(md|markdown)$/i.test(f.name)) return bad(`No table in "${f.name}". A Markdown table has a header line, then a line like | --- | --- |.`); }
      setPaste(text); usePaste(text, { text: note }, true, finding); };
    r.readAsArrayBuffer(f); };
  const issues: { text: string; fix?: Fix }[] = parsed ? (parsed.issues.length ? parsed.issues : parsed.errors.map((text) => ({ text }))) : [];
  const fixIt = (fix: Fix) => { const t = applyFix(paste, fix, meta); setPaste(t); usePaste(t); requestAnimationFrame(() => pasteRef.current?.focus()); };
  const loadSample = async () => { if (paste.trim() && !confirm("Replace the rows in the box with the example's?")) return;
    const m = await loadChart(meta.id); const d = m?.data;
    const flat = Array.isArray(d) && d.every((r) => r && typeof r === "object" && !Array.isArray(r) && Object.values(r).every((v) => v === null || typeof v !== "object"));
    setPaste(flat ? toCsv(d as Record<string, unknown>[]) : JSON.stringify(d, null, 2) + "\n"); setParsed(null); setFileNote({ text: "The example's rows, in the format the chart takes. Edit them or use them as they are." }); };
  const clearData = () => { suggRun.current++; setSugg(null); setMine(null); setCols(null); setParsed(null); setPaste(""); setFileNote(null); if (!look.frame.citation) edit((l) => { l.frame.citation = true; }); setNonce((n) => n + 1); };
  // a reset puts the group back exactly: the defaults, then a fresh mount of the chart (nothing carried over from the old drawing)
  const reset = (group: "look" | "text" | "frame" | "motion" | "sound" | "feel" | "physics") => { edit((l) => { const d = defaultLook();
    if (group === "feel") l.feel = d.feel;
    else if (group === "physics") l.physics = d.physics;
    else if (group === "look") Object.assign(l, { theme: d.theme, tone: d.tone, paper: d.paper, pattern: d.pattern, mode: d.mode }, { motion: { ...l.motion, soundTheme: d.motion.soundTheme } });
    else if (group === "frame") { l.frame = { ...d.frame, size: l.frame.size, title: l.frame.title, howToRead: l.frame.howToRead, eyebrow: l.frame.eyebrow }; l.annotations = true; }
    else if (group === "text") { l.text = d.text; Object.assign(l.frame, { title: d.frame.title, howToRead: d.frame.howToRead, eyebrow: d.frame.eyebrow }); }
    else if (group === "motion") Object.assign(l.motion, { speed: d.motion.speed, faster: d.motion.faster });
    else Object.assign(l.motion, { sound: d.motion.sound, soundLevel: d.motion.soundLevel, soundVolume: d.motion.soundVolume }); });
    setNonce((n) => n + 1); };
  const D = renderDpr(W, H), fd = frameDefaults(W / D, H / D);
  const fam = FAMILIES.find((f) => f.id === meta.family)?.name ?? meta.family;
  const interactive = (meta as ChartMeta & { interactive?: string[] }).interactive;
  const chartOpts: SelectOption[] = FAMILIES.flatMap((f) => CHARTS.filter((c) => c.family === f.id).map((c) => ({ value: c.id, label: c.name, group: f.name })));
  const tabs = TABS.filter(([k]) => k !== "physics" || meta.physics?.length);
  const shown: Tab = tabs.some(([k]) => k === tab) ? tab : "look";

  return (
    <main ref={mainRef} className="wrap st">
      <header className="st-h">
        <h1>Studio</h1><p>Set the type, size and motion of a chart before you record it, then render it on your machine.</p>
      </header>
      {boot.errors.length > 0 && <p className="st-warn" role="alert">Some of the link's look couldn't be used, so those settings are back to default: {boot.errors.join("; ")}.</p>}

      <div className="st-grid" data-find={q.get("tab") === shown ? "true" : undefined}>
        <div className="st-left">
          <div className="st-card-h">
            <span className="cr-dot" data-f={meta.family} aria-hidden="true" />
            <span id="st-chart-l" className="st-vh">Chart</span>
            <Pick id="st-chart" labelledBy="st-chart-l" className="st-chart" value={meta.id} options={chartOpts} onChange={(v) => nav(`/studio/${v}${location.search}`)} />
            <span className="st-tags">
              <span className="st-tag">{fam}</span>
              {meta.mobile && <span className="st-tag" title={meta.mobileNote}>{MOB[meta.mobile]}</span>}
              {!!interactive?.length && <span className="st-tag" title={`Interactive: ${interactive.join(", ")}`}>Interactive</span>}
            </span>
          </div>
          <div className="st-screens" role="radiogroup" aria-label="Preview on">
            {SCREENS.map((s) => <button key={s.id} type="button" role="radio" className="cr-chip" aria-checked={device === s.id} onClick={() => { setDevice(s.id); }}>{s.label}</button>)}
            {device === "iphone" && <button type="button" className="cr-chip" aria-pressed={turned} onClick={() => { setTurned(!turned); }}>{turned ? "Turn upright" : "Turn sideways"}</button>}
            {device !== "video" && <span className="st-note st-screen-note">The chart as a web page at this screen's size. Theme, data and add-ons apply; type sizes and the frame are for video.</span>}
          </div>
          <section className="st-preview" aria-label="Preview">
            {device === "video"
              ? <Stage meta={mine ? ownMeta : meta} look={look} data={mine} source={own ? (look.frame.citation ? (credit.trim() || "your data") : false) : meta.source} nonce={nonce} play={format !== "png"} onPhysics={setOwn} onSteps={setSteps} />
              : <Device kind={device} turned={turned} id={meta.id} state={{ theme: look.theme, tone: look.tone, paper: look.paper, pattern: look.pattern, mode: look.mode, data: mine ?? undefined, labels: labels ?? undefined, source: own ? (look.frame.citation ? (credit.trim() || "your data") : false) : undefined, addons: look.addons, nonce }} />}
          </section>
          <div className="st-bar">
            <span className="st-px"><b>{W} × {H}</b></span>
            <button type="button" className="cr-chip" onClick={() => setNonce((n) => n + 1)}>↻ Replay</button>
            <button type="button" className="cr-chip" onClick={undo} disabled={hist.i === 0} aria-keyshortcuts="Control+Z Meta+Z">Undo</button>
            <button type="button" className="cr-chip" onClick={redo} disabled={hist.i >= hist.stack.length - 1} aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z">Redo</button>
            <span className="cr-spacer" />
            {format !== "png" && <FasterControl look={look} seconds={seconds} edit={edit} />}
            <button type="button" className="cr-chip st-main" onClick={() => { setTab("export"); document.getElementById("st-group-export")?.focus(); }}>Export</button>
          </div>
          {RM && <p className="st-note">Your system asks for reduced motion, so the preview shows the finished chart. The video still moves at the speed you set.</p>}
        </div>

        <aside className="st-panel" aria-label="Settings">
          <Tabs tabs={tabs as unknown as [Tab, string][]} value={shown} onChange={setTab} />
          <div className="st-tabpanel" role="tabpanel" id={`st-panel-${shown}`} aria-labelledby={shown === "export" ? "st-group-export" : `st-tab-${shown}`} tabIndex={0}>
            {shown === "look" && <Group title="Look" onReset={() => reset("look")}>
              <div className="st-presets" role="group" aria-label="Presets">
                {STUDIO_PRESETS.map((p) => <button key={p.name} type="button" className="cr-chip" onClick={() => edit(p.set)}>{p.name}</button>)}</div>
              <Select id="size" label="Output size" value={SIZES.find((s) => s.size === look.frame.size)?.size ?? "custom"}
                options={[...SIZES.map((s) => ({ value: s.size, label: s.label, hint: s.size.replace("x", " × ") + " px" })), { value: "custom", label: "Custom" }]}
                onChange={(v) => edit((l) => { if (v !== "custom") l.frame.size = v; else if (SIZES.some((s) => s.size === l.frame.size)) l.frame.size = "1200x1200"; })} />
              {!SIZES.some((s) => s.size === look.frame.size) && <SizeFields w={W} h={H} onChange={(w, h) => edit((l) => { l.frame.size = `${w}x${h}`; }, "size")} />}
              <Select id="theme" label="Theme" value={look.theme} options={PRESETS.map((p) => ({ value: p, label: p[0].toUpperCase() + p.slice(1) }))} onChange={(v) => edit((l) => { l.theme = v; })} />
              <Seg label="Colours" value={look.tone} options={[["soft", "Soft"], ["bold", "Bold"]]} onChange={(v) => edit((l) => { l.tone = v as Look["tone"]; if (l.paper !== "own") l.paper = v === "bold" ? "frost" : "warm"; })} />
              <Select id="paper" label="Paper" value={look.paper}
                options={[...PAPERS.map((p) => ({ value: p.name, label: p.label, preview: <i className="st-sw" style={{ background: (p[look.mode] as Record<string, string>).paper }} /> })), { value: "own", label: "Theme's own" }]}
                onChange={(v) => edit((l) => { l.paper = v as Look["paper"]; })} />
              <Select id="pattern" label="Pattern" value={look.pattern === "page-dots" ? "card-dots" : look.pattern} options={PATTERN_OPTS} onChange={(v) => edit((l) => { l.pattern = v as Look["pattern"]; })} />
              <Seg label="Mode" value={look.mode} options={[["dark", "Dark"], ["light", "Light"]]} onChange={(v) => edit((l) => { l.mode = v as Look["mode"]; })} />
              <Select id="sset" label="Sound set" value={look.motion.soundTheme}
                options={SOUND_THEMES.map((s) => ({ value: s, label: { auto: "Follows the tone", quiet: "Quiet: Bold, lower and softer", bold: "Bold: glass and click" }[s],
                  hint: { auto: `Now ${look.theme !== "ink" && look.tone === "bold" ? "bold" : "quiet"}`, bold: "Glass bells", quiet: "The same glass, an octave down" }[s] }))}
                onChange={(v) => edit((l) => { l.motion.soundTheme = v as Look["motion"]["soundTheme"]; })} />
              <p className="st-note">The sound set is part of the look: every chart plays the same set with this look.</p>
            </Group>}

            {shown === "theme" && <ThemeStudio theme={look.theme} tone={look.tone} onTheme={(p) => edit((l) => { l.theme = p; })} onTone={(t) => edit((l) => { l.tone = t; })} />}
            {shown === "type" && <Group title="Type" onReset={() => reset("text")}>
              <Slider id="t-title" label="Title size" unit="px" min={16} max={160} step={1} value={look.text.title} auto={Math.round(fd.title * D)} onChange={(v) => edit((l) => { l.text.title = v; }, "t-title")} />
              <Slider id="t-sub" label="How-to-read size" unit="px" min={10} max={80} step={1} value={look.text.subtitle} auto={Math.round(fd.subtitle * D)} onChange={(v) => edit((l) => { l.text.subtitle = v; }, "t-sub")} />
              <Slider id="t-lab" label="Labels and ticks" unit="×" min={0.5} max={3} step={0.05} value={look.text.labels} onChange={(v) => edit((l) => { l.text.labels = v ?? 1; }, "t-lab")} />
              <Slider id="t-val" label="Values" unit="×" min={0.5} max={3} step={0.05} value={look.text.values} onChange={(v) => edit((l) => { l.text.values = v ?? 1; }, "t-val")} />
              <Slider id="t-big" label="Big numbers" unit="×" min={0.5} max={3} step={0.05} value={look.text.big} onChange={(v) => edit((l) => { l.text.big = v ?? 1; }, "t-big")} />
              {(["title", "labels", "values"] as const).map((k) => (
                <Select key={k} id={`w-${k}`} label={`${k === "title" ? "Title" : k === "labels" ? "Label" : "Value"} weight`} value={String(look.text.weights[k] ?? "")}
                  options={[{ value: "", label: "Theme's" }, ...WEIGHTS.map((w) => ({ value: String(w), label: `${w}${w === 400 ? " regular" : w === 700 ? " bold" : ""}` }))]}
                  onChange={(v) => edit((l) => { l.text.weights[k] = v ? +v : null; })} />))}
              {(["display", "body", "hand"] as const).map((r) => (
                <Select key={r} id={`f-${r}`} label={r === "display" ? "Title font" : r === "body" ? "Label font" : "Note font"} value={look.text.fonts[r]}
                  options={[{ value: "", label: "Tone's own" }, ...FONTS.filter((f) => f.roles.includes(r)).map((f) => ({ value: f.name, label: f.name }))]}
                  onChange={(v) => edit((l) => { l.text.fonts[r] = v; })} />))}
              <fieldset className="st-toggles"><legend>Show</legend>
                <Toggle label="Title" on={look.frame.title} set={(v) => edit((l) => { l.frame.title = v; })} />
                <Toggle label="How to read" on={look.frame.howToRead} set={(v) => edit((l) => { l.frame.howToRead = v; })} />
                <Toggle label="Small label above title" on={look.frame.eyebrow} why="eyebrow-why" hint set={(v) => edit((l) => { l.frame.eyebrow = v; })} />
              </fieldset>
              <p className="st-note" id="eyebrow-why">A short line in small capitals above the title, naming the topic (designers call it an eyebrow). Only some charts have one.</p>
              {look.frame.eyebrow && <Slider id="t-eye" label="Its letter spacing" unit="em" min={0} max={0.6} step={0.01} value={look.text.eyebrowSpacing} auto={0.18} onChange={(v) => edit((l) => { l.text.eyebrowSpacing = v; }, "t-eye")} />}
            </Group>}

            {shown === "frame" && <Group title="Frame" onReset={() => reset("frame")}>
              <Slider id="pad" label="Padding" unit="px" min={0} max={240} step={2} value={look.frame.padding} auto={Math.round(fd.pp * D)} onChange={(v) => edit((l) => { l.frame.padding = v; }, "pad")} />
              <Slider id="rad" label="Corner radius" unit="px" min={0} max={120} step={2} value={look.frame.radius} onChange={(v) => edit((l) => { l.frame.radius = v ?? 0; }, "rad")} />
              <fieldset className="st-toggles"><legend>Show</legend>
                <Toggle label="Legend" on={look.frame.legend} set={(v) => edit((l) => { l.frame.legend = v; })} />
                <Toggle label="Source line" on={look.frame.citation || !own} disabled={!own} why="source-why" set={(v) => edit((l) => { l.frame.citation = v; })} />
                <Toggle label="Detail strip (web)" on={look.frame.detail} set={(v) => edit((l) => { l.frame.detail = v; })} />
                <Toggle label="Watermark preview" on={look.frame.watermark} set={(v) => edit((l) => { l.frame.watermark = v; })} />
              </fieldset>
              {!own && <p className="st-note" id="source-why">The source line stays on the example's data: its licence asks for the credit. Paste your own rows to drop it.</p>}
              {look.frame.watermark && <p className="st-note">Renders carry the mark; turn it off here or with <code>--no-mark</code>.</p>}
            </Group>}

            {shown === "motion" && <>
              <Group title="Speed" onReset={() => reset("motion")}>
                <Slider id="speed" label="Base speed" unit="×" min={0.25} max={3} step={0.05} marks={[0.5, 1, 1.5, 2]} value={look.motion.speed} auto={autoSpeed({ steps })} onChange={(v) => edit((l) => { l.motion.speed = v; }, "speed")} />
                <p className="st-note">{look.motion.speed == null ? `Automatic: ${steps ? `${steps} Play steps, so ` : ""}${base > 1 ? `it plays at ${base}× and the video lands around 12 s` : "normal speed; the video is short already"}. ` : "Set by hand; empty it for automatic. "}Faster, under the preview, speeds it up on top.</p>
              </Group>
              <Group title="Feel" onReset={() => reset("feel")}>
                <Seg label="Preset" value={look.feel.preset} options={FEELS.map((f) => [f, FEEL[f].label])} onChange={(v) => edit((l) => { setFeel(l, v as FeelName); })} />
                <Slider id="fe-spring" label="Springiness" unit="" min={0} max={1} step={0.05} value={look.feel.springiness} onChange={(v) => edit((l) => { l.feel.springiness = v ?? 0; l.feel.preset = l.feel.springiness > 0 ? "lively" : "calm"; }, "fe-spring")} />
                <Toggle label="Hover" on={look.feel.hover} set={(v) => edit((l) => { l.feel.hover = v; })} />
                <p className="st-note">{RM ? "Your system asks for reduced motion, so this preview stays Calm. " : ""}Calm is still; Lively settles on a soft spring.{meta.physics?.length ? " With Lively, once the chart settles, grab and fling a ball, or double-tap to shake it." : ""} Hover: a mark leans and swells a little under the pointer.</p>
              </Group>
            </>}

            {shown === "sound" && <Group title="Sound" onReset={() => reset("sound")}>
              <Toggle label="Sound in the video" on={look.motion.sound} set={(v) => { edit((l) => { l.motion.sound = v; }); sound.on = v; }} />
              <Select id="slevel" label="Loudness" value={look.motion.soundLevel} options={SOUND_LEVELS.map((s) => ({ value: s, label: { ambient: "Ambient", soft: "Soft", normal: "Normal" }[s], hint: { ambient: "Under a voice-over", soft: "", normal: "On its own" }[s] || undefined }))} onChange={(v) => edit((l) => { l.motion.soundLevel = v as Look["motion"]["soundLevel"]; })} />
              <Slider id="svol" label="Volume" unit="×" min={0} max={1} step={0.05} marks={[0.5]} value={look.motion.soundVolume} onChange={(v) => edit((l) => { l.motion.soundVolume = v ?? 1; }, "svol")} />
              <div className="st-row st-inline">
                <button type="button" className="cr-chip" onClick={() => { const t = look.motion.soundTheme === "auto" ? (look.theme === "ink" ? "quiet" : look.tone) : look.motion.soundTheme; const p = (soundLib as any).previewSound; if (p) p("highlight", t, 3); }}>Hear the hover</button>
              </div>
              <Select id="smotion" label="Motion sound" value={look.motion.motionSound ?? "auto"} options={MOTION_SOUNDS.map((v) => ({ value: v, label: MOTION_SOUND_LABEL[v], hint: MOTION_SOUND_HINT[v] }))} onChange={(v) => { edit((l) => { l.motion.motionSound = v as MotionSoundPick; }); if (v !== "auto" && v !== "none") { const t = lookSoundSet(look); (soundLib as any).previewMotion?.(v === "roll" ? "d" : v, t); } }} />
              <p className="st-note">The sound the chart makes while it draws, timed to its motion. Auto picks one from how the chart moves; press ↻ on the chart to hear it with the motion. It goes into the look, so Get code and the video carry it.</p>
              <p className="st-note">The set itself is in Look. Steps play silent; a chart sounds only for single moments.</p>
            </Group>}

            {shown === "physics" && meta.physics?.length ? <PhysicsGroup keys={meta.physics} look={look} own={own_} edit={edit} onReset={() => reset("physics")} /> : null}

            {shown === "annotations" && <Group title="Annotations" onReset={() => edit((l) => { l.annotations = true; })}>
              <Toggle label="Show the chart's annotations" on={look.annotations} set={(v) => edit((l) => { l.annotations = v; })} />
              <p className="st-note">Underlines, highlights, badges, arrows and notes the chart draws itself.</p>
            </Group>}
            {shown === "annotations" && <AddonsGroup meta={mine ? ownMeta : meta} look={look} edit={edit} />}

            {shown === "data" && <Group title="Data" onReset={clearData} resetLabel="Use the example">
              {finding ? <p className="st-note">Paste spreadsheet rows with column headers or drop a CSV to see up to three chart suggestions. Your data stays in this browser.</p> : <p className="st-note">Paste CSV, TSV, JSON or a Markdown table with the fields <code>{meta.fields.map((f) => f.name).join(", ")}</code>, or drop a file on the box. It stays in this browser.</p>}
              <label className="st-l" htmlFor="paste">Your rows</label>
              <textarea ref={pasteRef} id="paste" rows={5} spellCheck={false} value={paste} onChange={(e) => {
                const value = e.target.value;
                setPaste(value);
                if (fileNote) setFileNote(null);
                suggRun.current++;
                setSugg(null);
                if (finding && (e.nativeEvent as InputEvent).inputType === "insertFromPaste" && value.trim()) usePaste(value, null, true, true);
              }} aria-describedby="paste-msg paste-files" placeholder={`${meta.fields.map((f) => f.name).join(",")}\n…`}
                className={over ? "is-over" : undefined} onDragEnter={(e) => { if (!isFileDrag(e)) return; e.preventDefault(); setOver(true); }}
                onDragOver={(e) => { if (!isFileDrag(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; if (!over) setOver(true); }}
                onDragLeave={() => setOver(false)} onDrop={(e) => { setOver(false); if (!isFileDrag(e)) return; e.preventDefault(); readFile(e.dataTransfer.files[0]); }} />
              <div className="st-actions">
                <button type="button" className="cr-chip st-tap" onClick={() => usePaste(paste, null, false, finding)} disabled={!paste.trim()}>Use these rows</button>
                <button type="button" className="cr-chip st-tap" onClick={() => fileRef.current?.click()} aria-describedby="paste-files">Upload a file</button>
                <button type="button" className="cr-chip st-tap" onClick={loadSample}>Load a sample</button>
                <input ref={fileRef} id="st-file" type="file" className="st-vh" tabIndex={-1} aria-hidden="true" accept={FILE_ACCEPT} onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = ""; }} />
                {own && <button type="button" className="cr-chip st-tap" onClick={() => download(Array.isArray(mine) ? "rows.csv" : "rows.json", rowsCsv, "text/plain")}>Download {Array.isArray(mine) ? "rows.csv" : "rows.json"}</button>}
              </div>
              <p className="st-note st-small" id="paste-files">Files: .csv, .tsv, .json, .md or .txt, up to 2 MB. Read here, never uploaded.</p>
              <div id="paste-msg" aria-live="polite">
                {fileNote && (fileNote.bad ? <ul className="st-err"><li>{fileNote.text}</li></ul> : <p className="st-note">{fileNote.text}</p>)}
                {parsed?.errors.length && !(finding && (sugg === "busy" || sugg?.list.length)) ? <ul className="st-err">
                  {issues.slice(0, 5).map((x) => <li key={x.text}>{x.text}
                    {x.fix && <> <button type="button" className="st-link" onClick={() => fixIt(x.fix!)}>{x.fix.label}</button></>}</li>)}
                  {issues.length > 5 && <li className="st-more">And {issues.length - 5} more.</li>}
                </ul> : own ? <p className="st-ok">Showing your {ownRows} {ownRows === 1 ? "row" : "rows"}.</p> : null}
                {parsed?.warnings.map((w) => <p key={w} className="st-note">{w}</p>)}
              </div>
              {own && <label className="st-row"><span className="st-l">Credit line</span><input type="text" value={credit} onChange={(e) => setCredit(e.target.value)} placeholder="Source: your data" /></label>}
              {sugg && <section className="st-sugg" aria-labelledby="sugg-h" aria-busy={sugg === "busy"}>
                <h3 id="sugg-h" className="st-l">{parsed?.errors.length ? "Charts these rows fit" : "Other charts for these rows"}</h3>
                {sugg === "busy" ? <p className="st-note st-small">Finding charts that fit…</p> : <>
                  {sugg.about && <p className="st-note st-small">Your rows: {sugg.about}.</p>}
                  {sugg.list.length ? <ul className="st-sugg-list">{sugg.list.map((x) => <li key={x.id}>
                    <button type="button" className="st-sugg-card" onClick={() => openSuggestion(x)}>
                      <span className="cr-dot" aria-hidden="true" />
                      <span className="st-sugg-t"><b>{x.name}</b><span>{x.why}</span><small>{FAMILIES.find((f) => f.id === x.family)?.everyday ?? x.family}</small></span>
                      <span className="st-sugg-go" aria-hidden="true">→</span>
                    </button></li>)}</ul>
                  : <p className="st-note">{parsed && !parsed.errors.length ? <>No other chart takes these rows as they are. They work in the {meta.name}, shown here.</>
                    : <>No chart takes these rows as they are. Fix them above for the {meta.name}, or <button type="button" className="st-link" onClick={loadSample}>load its sample</button> to see the columns it takes.</>}</p>}
                </>}
              </section>}
            </Group>}

            {shown === "export" && <section className="st-group st-get" aria-labelledby="get-h">
              <div className="st-gh"><h2 id="get-h">Export</h2></div>
              <Seg label="Format" value={format} options={[["mp4", "MP4 video"], ["gif", "GIF"], ["png", "PNG image"]]} onChange={(v) => setFormat(v as "mp4" | "gif" | "png")} />
              {format !== "png" && <div className="st-row"><span className="st-lab">Faster</span><FasterControl look={look} seconds={seconds} edit={edit} /></div>}
              {sizeWarn && <p className="st-warn" role="status">{sizeWarn}</p>}
              {PRELAUNCH && <p className="st-note">The <code>chartreuse</code> command is on npm at launch. Until then, keep the look: download look.json, or use the PNG button on any chart.</p>}
              <p className="st-note">In your project, save the look as <code>look.json</code>{own ? <> and your rows as <code>{Array.isArray(mine) ? "rows.csv" : "rows.json"}</code></> : null}, then run:</p>
              <pre className="st-cmd" tabIndex={0} aria-label="Render command">{cmd}</pre>
              <div className="st-actions">
                <button type="button" className="cr-chip st-main" onClick={() => copy(cmd, "Command")}>Copy command</button>
                <button type="button" className="cr-chip" onClick={() => copy(lookJson, "Look JSON")}>Copy look JSON</button>
                <button type="button" className="cr-chip" onClick={() => download("look.json", lookJson + "\n", "application/json")}>Download look.json</button>
                <button type="button" className="cr-chip" onClick={() => copy(prompt, "Agent prompt")}>Copy agent prompt</button>
                <button type="button" className="cr-chip" onClick={() => copy(location.href, "Link")}>Copy link</button>
              </div>
              <p className="st-said" role="status" aria-live="polite">{said}</p>
              <details className="cr-fold"><summary>look.json</summary><pre className="st-json">{lookJson}</pre></details>
            </section>}
          </div>
        </aside>
      </div>
    </main>
  );
}

// ---------- Faster: 1×, 1.5×, 2×, 3× on top of the automatic speed, with the video's estimated length ----------
function FasterControl({ look, seconds, edit }: { look: Look; seconds: number; edit: (fn: (l: Look) => void, key?: string) => void }) {
  return (
    <span className="st-faster">
      <span className="st-seg" role="group" aria-label="Faster">
        {FASTERS.map((f) => <button key={f} type="button" className="cr-chip" aria-pressed={look.motion.faster === f} onClick={() => edit((l) => { l.motion.faster = f; })}>{f}×</button>)}
      </span>
      <span className="st-len" aria-live="polite">≈ {Math.round(seconds)} s</span>
    </span>
  );
}

// ---------- tabs: groups on top, their pages under them (WAI-ARIA tabs in each row: arrows move and select, Home/End) ----------
function Tabs({ tabs, value, onChange }: { tabs: [Tab, string][]; value: Tab; onChange: (t: Tab) => void }) {
  const have = new Set(tabs.map(([k]) => k)), label = Object.fromEntries(tabs) as Record<Tab, string>;
  const groups = GROUPS.map((g) => ({ ...g, tabs: g.tabs.filter((t) => have.has(t as Tab)) as Tab[] })).filter((g) => g.tabs.length);
  const group = groups.find((g) => g.tabs.includes(value)) ?? groups[0];
  const last = useRef<Record<string, Tab>>({}); last.current[group.id] = value; // each group reopens on the page it was left on
  const keys = (list: string[], at: number, go: (i: number) => void) => (e: React.KeyboardEvent) => {
    const n = list.length, i = e.key === "ArrowRight" || e.key === "ArrowDown" ? at + 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (i == null) return; e.preventDefault(); e.stopPropagation(); go((i + n) % n); };
  const pickGroup = (i: number, focus = false) => { const g = groups[i], t = last.current[g.id] ?? g.tabs[0]; onChange(t); if (focus) requestAnimationFrame(() => document.getElementById(`st-group-${g.id}`)?.focus()); };
  const pickTab = (i: number, focus = false) => { const t = group.tabs[i]; onChange(t); if (focus) requestAnimationFrame(() => document.getElementById(`st-tab-${t}`)?.focus()); };
  const gi = groups.indexOf(group), ti = group.tabs.indexOf(value);
  return (
    <div className="st-nav">
      <div className="st-tabs" role="tablist" aria-label="Settings" style={{ "--cols": groups.length } as React.CSSProperties} onKeyDown={keys(groups.map((g) => g.id), gi, (i) => pickGroup(i, true))}>
        {groups.map((g) => <button key={g.id} id={`st-group-${g.id}`} type="button" role="tab" aria-selected={g === group} aria-controls={group.tabs.length > 1 ? "st-subtabs" : `st-panel-${value}`}
          tabIndex={g === group ? 0 : -1} className="st-tab" onClick={() => pickGroup(groups.indexOf(g))}>{g.label}</button>)}
      </div>
      {group.tabs.length > 1 && <div className="st-subtabs" id="st-subtabs" role="tablist" aria-label={group.label} onKeyDown={keys(group.tabs, ti, (i) => pickTab(i, true))}>
        {group.tabs.map((t) => <button key={t} id={`st-tab-${t}`} type="button" role="tab" aria-selected={t === value} aria-controls={`st-panel-${t}`} tabIndex={t === value ? 0 : -1}
          className="st-subtab" onClick={() => pickTab(group.tabs.indexOf(t))}>{label[t]}</button>)}
      </div>}
    </div>
  );
}

// ---------- the preview: the chart at the output's real CSS size (as a render draws it), scaled to fit ----------
// play: step through the chart's Play steps after its entry motion, as an MP4 render does (a PNG is the resting chart)
function Stage({ meta, look, data, source, nonce, play, onPhysics, onSteps }: { meta: ChartMeta; look: Look; data: unknown; source: ChartMeta["source"] | string | false; nonce: number; play: boolean; onPhysics?: (own: PhysicsValues) => void; onSteps?: (n: number) => void }) {
  const physKey = (meta.physics?.length ? JSON.stringify(look.physics) : "") + JSON.stringify(look.feel); // a physics or feel change re-runs the chart
  const [W, H] = parseSize(look.frame.size) ?? [1080, 1920], D = renderDpr(W, H), w = W / D, h = H / D, d = frameDefaults(w, h);
  const box = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null), handle = useRef<LookHandle | null>(null), lookRef = useRef(look);
  const [room, setRoom] = useState({ w: 600, h: 700 }); lookRef.current = look;
  // the room: the column's width, and the height under the stage's place on the page (less the bar under it), so the whole
  // card and its bar are in view at once on a desktop; phones get most of the screen
  useLayoutEffect(() => { const el = box.current!; const on = () => { const top = el.getBoundingClientRect().top + scrollY;
      setRoom({ w: el.clientWidth, h: innerWidth < 900 ? innerHeight * 0.4 : innerHeight - Math.min(top, 300) - 56 }); };
    on(); const ro = new ResizeObserver(on); ro.observe(el); addEventListener("resize", on); return () => { ro.disconnect(); removeEventListener("resize", on); }; }, []);
  const k = Math.min(room.w / w, Math.max(240, room.h) / h);
  // portrait with the automatic title: shrink it until it fits 2 lines (the render's fitTitle)
  const fitTitle = (el: HTMLElement) => { const t = el.querySelector<HTMLElement>(".cr-title"); if (!t) return; t.style.fontSize = "";
    if (!d.portrait || lookRef.current.text.title != null) return;
    for (let s = d.title; s >= d.titleMin - 0.01; s -= 0.25) { t.style.fontSize = s + "px"; if (t.offsetHeight <= s * 1.12 * 2 + 2) return; } t.style.fontSize = d.titleMin + "px"; };
  const space = (el: HTMLElement) => { const head = el.querySelector<HTMLElement>(".cr-head"), cs = getComputedStyle(el);
    return el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - (head && !d.side && getComputedStyle(head).display !== "none" ? head.offsetHeight + parseFloat(cs.rowGap || "0") : 0); };
  const refit = () => requestAnimationFrame(() => { if (frame.current) { fitTitle(frame.current); fitToFrame(frame.current); } });
  const siteKey = [look.theme, look.tone, look.paper, look.pattern, look.mode].join();
  useEffect(() => {
    let dead = false, stop = () => {};
    loadChart(meta.id).then((m) => { if (dead || !m || !frame.current) return; const el = frame.current;
      el.classList.add("cr-frame"); handle.current = applyLook(el, lookRef.current, { dpr: D, video: true }); // the look first: the drawing is sized under its title
      stop = mount(el, m.render, { meta, data: data ?? m.data, source, autoplay: play ? { after: () => new Promise((r) => setTimeout(r, 1600)), every: 700 } : undefined,
        physics: lookRef.current.physics, onPhysics, feel: lookRef.current.feel, addons: lookRef.current.addons, height: () => { fitTitle(el); return space(el); } });
      handle.current.scan();
      onSteps?.(play ? +(el.dataset.steps || 0) : 0);
      refit(); document.fonts?.ready.then(refit); });
    return () => { dead = true; handle.current?.stop(); handle.current = null; stop(); };
  }, [meta, data, source, look.frame.size, siteKey, nonce, play, physKey, JSON.stringify(look.addons)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!handle.current) return; handle.current.update(look); refit(); document.fonts?.ready.then(refit); }, [look]); // eslint-disable-line react-hooks/exhaustive-deps
  const vars = { width: w, height: h, transform: `scale(${k})`, "--st-p": `${d.pp}px`, "--st-pb": `${d.padBottom}px`, "--st-t": `${d.title}px`, "--st-s": `${d.subtitle}px`, "--st-gap": `${d.gap}px`,
    "--st-markw": look.frame.watermark ? "204px" : "32px" } as React.CSSProperties;
  return (
    <div ref={box} className="st-stagebox">
      <div className="st-fit" style={{ width: w * k, height: h * k }} role="img" aria-label={`Preview at ${W} by ${H} pixels, shown at ${Math.round(k * 100 / D)}%`}>
        <div className={`st-canvas${d.portrait ? " is-portrait" : ""}${d.side ? " is-side" : ""}`} style={vars}>
          <div ref={frame} />
          {look.frame.watermark && <div className="st-mark" aria-hidden="true"><i />Made with Chartreuse</div>}
        </div>
      </div>
    </div>
  );
}

// ---------- Preview on an iPhone or a MacBook: /embed/<id> in an iframe at the device's screen size, in its body ----------
type Screen = "video" | "iphone" | "mac";
const SCREENS: { id: Screen; label: string }[] = [{ id: "video", label: "Video" }, { id: "iphone", label: "iPhone" }, { id: "mac", label: "MacBook" }];
// CSS px: iPhone 16 (393 × 852) under its status bar and above Safari's bottom bar; MacBook Air 13" (1470 × 956) under the menu
// bar and a browser toolbar. The body around them is drawn in CSS (studio.css), scaled to fit the room.
const DEVICE = {
  iphone: { screen: [393, 852], top: 54, bottom: 80, side: 0, bezel: 14 },
  iphoneTurned: { screen: [852, 393], top: 24, bottom: 21, side: 59, bezel: 14 }, // sideways, Safari keeps pages clear of the island
  mac: { screen: [1470, 956], top: 24 + 52, bottom: 0, side: 0, bezel: 18 },
} as const;
function Device({ kind, turned, id, state }: { kind: Exclude<Screen, "video">; turned: boolean; id: string; state: EmbedState }) {
  const spec = kind === "mac" ? DEVICE.mac : turned ? DEVICE.iphoneTurned : DEVICE.iphone, [sw, sh] = spec.screen;
  const box = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null), stateRef = useRef(state); stateRef.current = state;
  const [room, setRoom] = useState({ w: 600, h: 700 });
  useLayoutEffect(() => { const el = box.current!; const on = () => { const top = el.getBoundingClientRect().top + scrollY;
      setRoom({ w: el.clientWidth, h: innerWidth < 900 ? innerHeight * 0.4 : innerHeight - Math.min(top, 300) - 56 }); };
    on(); const ro = new ResizeObserver(on); ro.observe(el); addEventListener("resize", on); return () => { ro.disconnect(); removeEventListener("resize", on); }; }, []);
  // the body's size around the screen: the phone's bezel all round; the laptop's lid bezel plus its base below
  const ow = sw + spec.bezel * 2, oh = sh + spec.bezel * 2 + (kind === "mac" ? 30 : 0), outerW = kind === "mac" ? ow * 1.12 : ow;
  const k = Math.min(room.w / outerW, Math.max(260, room.h) / oh, 1);
  const send = () => frame.current?.contentWindow?.postMessage({ type: "cr-embed", ...stateRef.current }, location.origin);
  useEffect(() => { const on = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.type === "cr-embed-ready" && e.source === frame.current?.contentWindow) send(); };
    addEventListener("message", on); return () => removeEventListener("message", on); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(send, [JSON.stringify(state)]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = new Date(), clock = `${now.getHours() % 12 || 12}:${String(now.getMinutes()).padStart(2, "0")}`;
  const name = kind === "mac" ? "MacBook" : `iPhone, ${turned ? "sideways" : "upright"}`;
  return (
    <div ref={box} className="st-stagebox">
      <div className="st-fit is-device" style={{ width: outerW * k, height: oh * k }} role="group" aria-label={`Preview on ${name}: ${sw} by ${sh} points, shown at ${Math.round(k * 100)}%`}>
        <div className={`st-device is-${kind}${turned ? " is-turned" : ""}`} style={{ width: outerW, height: oh, transform: `scale(${k})`, "--bz": `${spec.bezel}px` } as React.CSSProperties}>
          <div className="st-dev-body" style={{ width: ow, height: sh + spec.bezel * 2 }}>
            <div className="st-dev-screen" style={{ width: sw, height: sh }}>
              {kind !== "mac" && <div className="st-dev-island" aria-hidden="true" />}
              {kind === "iphone" && !turned && <div className="st-dev-status" aria-hidden="true"><b>{clock}</b><span><i className="sig" /><i className="wifi" /><i className="bat" /></span></div>}
              {kind === "mac" && <><div className="st-dev-menubar" aria-hidden="true"><span>Chartreuse</span><b>{clock}</b></div>
                <div className="st-dev-toolbar" aria-hidden="true"><span className="dots"><i /><i /><i /></span><span className="url">chartreuse · {id}</span></div></>}
              <iframe ref={frame} title={`${id} on ${name}`} src={`/embed/${id}`} style={{ position: "absolute", left: spec.side, top: spec.top, width: sw - 2 * spec.side, height: sh - spec.top - spec.bottom, border: 0 }} />
              {kind === "iphone" && <div className="st-dev-safari" aria-hidden="true" style={{ height: spec.bottom }}>{!turned && <span className="url">chartreuse · {id}</span>}<i className="home" /></div>}
            </div>
          </div>
          {kind === "mac" && <div className="st-dev-base" aria-hidden="true"><i /></div>}
        </div>
      </div>
    </div>
  );
}

// ---------- add-ons: a callout at a data point and a coloured underline in the title (src/lib/addons.ts), saved in look.addons ----------
function AddonsGroup({ meta, look, edit }: { meta: ChartMeta; look: Look; edit: (fn: (l: Look) => void, key?: string) => void }) {
  const list: Addon[] = look.addons ?? addonsOf(meta.annotations);
  const callout = list.find((a) => a.type === "callout") as Extract<Addon, { type: "callout" }> | undefined;
  const under = list.find((a) => a.type === "underline") as Extract<Addon, { type: "underline" }> | undefined;
  const [picking, setPicking] = useState(false), [points, setPoints] = useState<{ label: string; value: string }[]>([]);
  const [draft, setDraft] = useState<{ at: string; text: string } | null>(null), [words, setWords] = useState<string | null>(null);
  const viz = () => document.querySelector(".st-canvas .cr-viz");
  const put = (type: Addon["type"], a: Addon | null) => edit((l) => { const cur = (l.addons ?? addonsOf(meta.annotations)).filter((x) => x.type !== type); l.addons = a ? [...cur, a] : cur; });
  // pick a point: the next click on a mark in the preview chooses it (or choose from the list)
  useEffect(() => { if (!picking) return; const v = viz(); setPoints(v ? markLabels(v) : []);
    const on = (e: MouseEvent) => { const v2 = viz(); if (!v2 || !v2.contains(e.target as Node)) return; const m = markFor(v2, e.target as Element); if (!m) return;
      e.preventDefault(); e.stopPropagation(); setDraft({ at: m.at, text: "{label}: {value}" }); setPicking(false); };
    document.addEventListener("click", on, true); return () => document.removeEventListener("click", on, true); }, [picking]);
  const pickWords = () => { const sel = getSelection(), t = document.querySelector(".st-canvas .cr-title");
    const w = sel && t && sel.anchorNode && t.contains(sel.anchorNode) ? sel.toString().trim() : ""; setWords(w || under?.words || ""); };
  return (
    <Group title="Callout and underline" onReset={() => { edit((l) => { l.addons = null; }); setDraft(null); setWords(null); }} resetLabel="Chart's own">
      <p className="st-note">A callout ties a note to one data point; the title's key words take a theme ink (or a hand-drawn underline). Write notes from the chart's own data: <code>{"{label}"}</code> and <code>{"{value}"}</code> quote the mark.</p>
      <div className="st-addon">
        <span className="st-l">Callout</span>
        {callout && !draft && <span className="st-px">{callout.text.replace("{label}", String(callout.at)).replace("{value}", "…")} <i>at {String(callout.at)}</i></span>}
        <button type="button" className="cr-chip" aria-pressed={picking} onClick={() => { setPicking(!picking); setDraft(null); }}>{picking ? "Click a mark in the preview…" : callout ? "Move callout" : "Add callout"}</button>
        {callout && <button type="button" className="cr-chip" onClick={() => put("callout", null)}>Remove</button>}
      </div>
      {callout && <Seg label="Callout style" value={callout.style ?? "auto"} options={[["auto", "Auto"], ["label", "Label"], ["arrow", "Arrow"], ["ring", "Ring"]]}
        onChange={(v) => put("callout", { ...callout, style: v === "auto" ? undefined : (v as "label" | "arrow" | "ring") })} />}
      {callout && <p className="st-note">Label sits beside the mark (bars, lines); Arrow points from the note (a mark with room round it); Ring circles the mark and puts the note in the quietest corner (dense grids). Auto picks from the mark.</p>}
      {picking && points.length > 0 && <Select id="ad-point" label="Or pick a point" value="" options={[{ value: "", label: "Choose…" }, ...points.map((p) => ({ value: p.label, label: `${p.label}: ${p.value}` }))]} onChange={(v) => { if (v) { setDraft({ at: v, text: "{label}: {value}" }); setPicking(false); } }} />}
      {draft && <div className="st-addon">
        <label className="st-l" htmlFor="ad-text">Note at {draft.at}</label>
        <input id="ad-text" type="text" maxLength={120} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
        <button type="button" className="cr-chip" disabled={!draft.text.trim()} onClick={() => { put("callout", { type: "callout", at: draft.at, text: draft.text.trim() }); setDraft(null); }}>Save</button>
      </div>}
      <div className="st-addon">
        <span className="st-l">Underline</span>
        {under && words == null && <span className="st-px">“{under.words}”</span>}
        <button type="button" className="cr-chip" onMouseDown={(e) => e.preventDefault()} onClick={pickWords} title="Select words in the title first, then press">Underline</button>
        {under && <button type="button" className="cr-chip" onClick={() => { put("underline", null); setWords(null); }}>Remove</button>}
      </div>
      {under && <Seg label="Title words" value={under.style ?? "auto"} options={[["auto", "Auto"], ["ink", "Ink"], ["underline", "Underline"]]}
        onChange={(v) => put("underline", { ...under, style: v === "auto" ? undefined : (v as "ink" | "underline") })} />}
      {words != null && <div className="st-addon">
        <label className="st-l" htmlFor="ad-words">Words</label>
        <input id="ad-words" type="text" maxLength={80} value={words} onChange={(e) => setWords(e.target.value)} />
        {!meta.title.toLowerCase().includes(words.trim().toLowerCase()) && <span className="st-warn">not in the title</span>}
      </div>}
      {(words != null || under) && <div className="st-addon" role="group" aria-label="Underline colour">
        <span className="st-l">Colour</span>
        {[0, 1, 2, 3, 4, 5].map((i) => <button key={i} type="button" className="cr-chip" aria-label={`Theme colour ${i + 1}`} aria-pressed={(under?.ink ?? 0) === i && words == null}
          style={{ width: 36, height: 36, minHeight: 36, padding: 0, borderRadius: 999, background: `var(--c${i + 1})` }}
          onClick={() => { const w = (words ?? under?.words ?? "").trim(); if (!w || !meta.title.toLowerCase().includes(w.toLowerCase())) return; put("underline", { type: "underline", words: w, in: "title", ink: i }); setWords(null); }} />)}
      </div>}
    </Group>
  );
}

// ---------- physics (charts with meta.physics): only the settings the chart reads; a change re-runs the drop ----------
function PhysicsGroup({ keys, look, own, edit, onReset }: { keys: PhysicsKey[]; look: Look; own: PhysicsValues | null; edit: (fn: (l: Look) => void, key?: string) => void; onReset: () => void }) {
  const set = (k: PhysicsKey, v: number | null) => edit((l) => { (l.physics as Record<PhysicsKey, number | null>)[k] = PHYSICS[k].own ? v : v ?? 1; }, `ph-${k}`);
  return (
    <Group title="Physics" onReset={onReset}>
      {keys.map((k) => { const s = PHYSICS[k], seed = k === "seed";
        return <Slider key={k} id={`ph-${k}`} label={s.label} unit={s.unit} min={s.min} max={seed ? 9999 : s.max} step={s.step} value={look.physics[k]}
          auto={s.own ? (own ? +own[k].toFixed(3) : undefined) : undefined} onChange={(v) => set(k, v)} />; })}
      {keys.includes("seed") && <div className="st-row st-inline"><button type="button" className="cr-chip" onClick={() => set("seed", Math.floor(Math.random() * 10000))}>New seed</button></div>}
      <p className="st-note">Empty fields use the chart's own value. The same seed gives the same drop, so a video can be made again.</p>
    </Group>
  );
}

// ---------- controls ----------
function Group({ title, onReset, resetLabel = "Reset", children }: { title: string; onReset: () => void; resetLabel?: string; children: ReactNode }) {
  const id = `g-${title.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <section className="st-group" aria-labelledby={id}>
      <div className="st-gh"><h2 id={id}>{title}</h2><button type="button" className="st-reset" onClick={onReset} aria-label={`${resetLabel}: ${title}`}>{resetLabel}</button></div>
      {children}
    </section>
  );
}
function Slider({ id, label, unit, min, max, step, value, auto, marks, onChange }: { id: string; label: string; unit: string; min: number; max: number; step: number; value: number | null; auto?: number; marks?: number[]; onChange: (v: number | null) => void }) {
  const shown = value ?? auto ?? min;
  const [txt, setTxt] = useState(value == null ? "" : String(value));
  useEffect(() => { setTxt(value == null ? "" : String(value)); }, [value]);
  const take = (s: string) => { setTxt(s); if (s.trim() === "" && auto != null) return onChange(null); const n = +s; if (s.trim() !== "" && Number.isFinite(n) && n >= min && n <= max) onChange(n); };
  return (
    <div className="st-row st-slider">
      <label htmlFor={id}>{label}{value == null && auto != null ? <span className="st-auto"> auto</span> : null}</label>
      <input id={id} type="range" min={min} max={max} step={step} value={shown} list={marks ? `${id}-marks` : undefined} aria-valuetext={`${shown}${unit === "×" ? " times" : ` ${unit}`}${value == null && auto != null ? ", automatic" : ""}`} onChange={(e) => onChange(+e.target.value)} />
      {marks && <datalist id={`${id}-marks`}>{marks.map((m) => <option key={m} value={m} label={unit === "×" ? `${m}×` : String(m)} />)}</datalist>}
      <span className="st-num"><input type="number" min={min} max={max} step={step} value={txt} placeholder={auto != null ? String(auto) : undefined} aria-label={`${label} in ${unit === "×" ? "times its own size" : unit}${auto != null ? " (empty for automatic)" : ""}`}
        onChange={(e) => take(e.target.value)} onBlur={() => setTxt(value == null ? "" : String(value))} /><span aria-hidden="true">{unit}</span></span>
    </div>
  );
}
function Select({ id, label, value, options, onChange }: { id: string; label: string; value: string; options: SelectOption[]; onChange: (v: string) => void }) {
  return (<div className="st-row"><span className="st-lab" id={`${id}-l`}>{label}</span><Pick id={id} labelledBy={`${id}-l`} value={value} options={options} onChange={onChange} /></div>);
}
function Seg({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (<div className="st-row"><span className="st-lab" id={`seg-${label}`}>{label}</span><div className="st-seg" role="group" aria-labelledby={`seg-${label}`}>
    {options.map(([v, l]) => <button key={v} type="button" className="cr-chip" aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}</div></div>);
}
// why: the id of the text that says why it is off (or, with hint, what it is)
function Toggle({ label, on, set, disabled, why, hint }: { label: string; on: boolean; set: (v: boolean) => void; disabled?: boolean; why?: string; hint?: boolean }) {
  return (<label className="st-tog"><input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => set(e.target.checked)} aria-describedby={disabled || hint ? why : undefined} /><span>{label}</span></label>);
}
function SizeFields({ w, h, onChange }: { w: number; h: number; onChange: (w: number, h: number) => void }) {
  const [a, setA] = useState(String(w)), [b, setB] = useState(String(h));
  const ok = (x: string) => /^\d+$/.test(x) && +x >= 200 && +x <= 4096 && +x % 2 === 0;
  const go = (x: string, y: string) => { if (ok(x) && ok(y)) onChange(+x, +y); };
  return (<div className="st-row st-size"><span className="st-lab">Width × height</span>
    <span className="st-num"><input type="number" min={200} max={4096} step={2} value={a} aria-label="Width in pixels" aria-invalid={!ok(a)} onChange={(e) => { setA(e.target.value); go(e.target.value, b); }} /><span aria-hidden="true">×</span>
      <input type="number" min={200} max={4096} step={2} value={b} aria-label="Height in pixels" aria-invalid={!ok(b)} onChange={(e) => { setB(e.target.value); go(a, e.target.value); }} /><span aria-hidden="true">px</span></span>
    {(!ok(a) || !ok(b)) && <small className="st-err-s">Even numbers from 200 to 4096.</small>}</div>);
}
