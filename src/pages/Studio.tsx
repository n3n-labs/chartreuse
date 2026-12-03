import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CHARTS, byId, loadChart } from "../lib/registry";
import { FAMILIES, type ChartMeta } from "../lib/types";
import { mount } from "../lib/mount";
import { applyLook, decodeLook, defaultLook, encodeLook, fitToFrame, lookDiff, parseSize, resolveLook, videoDefaults,
  DEFAULT_LOOK, FONTS, PATTERNS, RENDER_DPR, SIZES, SOUND_THEMES, WEIGHTS, type Look, type LookHandle } from "../lib/look";
import { PHYSICS, type PhysicsKey, type PhysicsValues } from "../lib/look";
import { SOUND_LEVELS } from "../lib/look";
import { FEEL, FEELS, setFeel, type FeelName } from "../lib/look";
import { estimate, sizeWarning, videoSeconds } from "../../cli/estimate.mjs";
import { parseRows, toCsv, type Parsed } from "../lib/rows";
import { PRESETS, getLook as getSiteLook, setLook as setSiteLook } from "../lib/themeswitch";
import { PAPERS } from "../lib/themegen";
import * as soundLib from "../lib/sound";
import { addonsOf, markFor, markLabels, type Addon } from "../lib/addons";
import "./studio.css";

const { sound } = soundLib;
const KEY = "cr.studio.look";
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const RM = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// Presets: a size and type that read well there. They keep the theme, tone, paper, pattern and mode.
const STUDIO_PRESETS: { name: string; set: (l: Look) => void }[] = [
  { name: "Phone video", set: (l) => { l.frame.size = "1080x1920"; Object.assign(l.text, { title: 66, subtitle: 30, labels: 1.3, values: 1.3, big: 1.2 }); l.text.weights = { title: 800, labels: 500, values: 600 }; l.frame.padding = null; l.frame.howToRead = true; } },
  { name: "Square post", set: (l) => { l.frame.size = "1080x1080"; Object.assign(l.text, { title: 52, subtitle: 26, labels: 1.15, values: 1.15, big: 1.1 }); l.text.weights = { title: 800, labels: null, values: 600 }; l.frame.padding = null; l.frame.howToRead = true; } },
  { name: "Landscape slide", set: (l) => { l.frame.size = "1920x1080"; Object.assign(l.text, { title: 58, subtitle: 28, labels: 1.1, values: 1.1, big: 1.1 }); l.text.weights = { title: 700, labels: null, values: null }; l.frame.padding = 72; l.frame.howToRead = true; } },
  { name: "X Article cover", set: (l) => { l.frame.size = "1500x600"; Object.assign(l.text, { title: 46, subtitle: null, labels: 1, values: 1, big: 1 }); l.text.weights = { title: 800, labels: null, values: null }; l.frame.padding = 40; l.frame.howToRead = false; } },
];
const PATTERN_LABEL: Record<string, string> = { none: "None", "page-dots": "Dots (on the card in a video)", "card-dots": "Dots in the card", graph: "Graph" };

// ---------- a time warp for the preview's speed: d3 timers, timeouts and intervals run at `speed` ----------
const warp = (() => {
  if (typeof window === "undefined") return { set: (_: number) => {}, off: () => {} };
  const real = { now: performance.now.bind(performance), st: window.setTimeout, si: window.setInterval };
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

function initialLook(q: URLSearchParams): { look: Look; errors: string[] } {
  const s = q.get("look"); if (s) return decodeLook(s);
  try { const saved = localStorage.getItem(KEY); if (saved) return { look: resolveLook(JSON.parse(saved)), errors: [] }; } catch {}
  return { look: defaultLook(), errors: [] };
}

export function Studio() {
  const { id = "dumbbell" } = useParams(); const meta = byId.get(id); const nav = useNavigate();
  const [q, setQ] = useSearchParams();
  const [boot] = useState(() => initialLook(q));
  const [hist, setHist] = useState({ stack: [boot.look], i: 0 }); const last = useRef({ key: "", at: 0 });
  const look = hist.stack[hist.i];
  const [nonce, setNonce] = useState(0);
  const [paste, setPaste] = useState(""), [parsed, setParsed] = useState<Parsed | null>(null), [mine, setMine] = useState<unknown>(null), [credit, setCredit] = useState("");
  const [format, setFormat] = useState<"mp4" | "gif" | "png">(() => (q.get("format") === "png" ? "png" : q.get("format") === "gif" ? "gif" : "mp4")); // ?format=png: the preview shows the resting chart
  const [said, setSaid] = useState("");
  const [own_, setOwn] = useState<PhysicsValues | null>(null); // the chart's own physics values, shown as "auto"
  const [steps, setSteps] = useState(0); // the chart's Play steps (from the preview), for the size estimate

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
  useEffect(() => { warp.set(look.motion.speed); (window as any).__crSoundSpeed = look.motion.speed; return () => { (window as any).__crSoundSpeed = 1; }; }, [look.motion.speed]); // sounds throttle in real time at any speed

  // keyboard: undo / redo (not while typing in a field)
  useEffect(() => { const on = (e: KeyboardEvent) => { if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      const t = e.target as HTMLElement; if (t.closest("textarea, input[type=text], input[type=number]")) return; e.preventDefault(); e.shiftKey ? redo() : undo(); };
    addEventListener("keydown", on); return () => removeEventListener("keydown", on); }, []);

  if (!meta) return <main className="wrap page-h"><h1>No chart called "{id}"</h1><p><Link to="/studio/dumbbell">Open the Studio with the dumbbell</Link></p></main>;

  const [W, H] = parseSize(look.frame.size) ?? [1080, 1920];
  const flash = (s: string) => { setSaid(s); setTimeout(() => setSaid(""), 1800); };
  const copy = (text: string, what: string) => { navigator.clipboard?.writeText(text).then(() => flash(`${what} copied`), () => flash("Couldn't copy: select the text instead")); sound.pop(2); };
  const download = (name: string, text: string, type: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); flash(`${name} downloaded`); };
  const lookJson = JSON.stringify(lookDiff(look), null, 2);
  const cmd = `npx chartreuse render ${meta.id} --look look.json${mine ? " --data rows.csv" : ""}${mine && credit.trim() ? ` --source "${credit.trim().replace(/"/g, "'")}"` : ""} --format ${format} --size ${W}x${H}`;
  const rowsCsv = Array.isArray(mine) ? toCsv(mine as Record<string, unknown>[]) : mine ? JSON.stringify(mine) : "";
  const prompt = `Render the Chartreuse chart "${meta.id}" (${meta.name}) as a ${W}×${H} ${format.toUpperCase()} with this look. In the project that has Chartreuse (\`npx chartreuse add ${meta.id}\` adds the chart and its core, including chartreuse/lib/look.ts), save the look JSON below as look.json${mine ? `, save the rows below as rows.${Array.isArray(mine) ? "csv" : "json"} (and use that name after --data)` : ""}, then run \`${cmd}\` and report the file it wrote. Flags given on the command line override the look; the look's format is documented in docs/look-format.md, and \`chartreuse render --help\` lists the flags. look.json:\n${JSON.stringify(lookDiff(look))}${mine ? `\nrows:\n${rowsCsv}` : ""}`;
  const own = !!mine;
  const sizeWarn = format === "png" ? null : sizeWarning(estimate({ format, W, H, seconds: videoSeconds({ steps, speed: look.motion.speed }) }), format);
  // live playback follows the look's level and volume (ambient by default)
  useEffect(() => { const w = window as any; w.__crSoundLevel = look.motion.soundLevel; w.__crSoundVolume = look.motion.soundVolume; return () => { delete w.__crSoundLevel; delete w.__crSoundVolume; }; }, [look.motion.soundLevel, look.motion.soundVolume]);

  const usePaste = async () => { const m = await loadChart(meta.id); const p = parseRows(paste, meta, m?.data); setParsed(p); if (!p.errors.length) { setMine(p.data); setNonce((n) => n + 1); sound.chime(); } };
  const clearData = () => { setMine(null); setParsed(null); setPaste(""); if (!look.frame.citation) edit((l) => { l.frame.citation = true; }); setNonce((n) => n + 1); };
  const reset = (group: "look" | "text" | "frame" | "motion" | "feel") => edit((l) => { const d = defaultLook(); if (group === "feel") { l.feel = d.feel; return; }
    if (group === "look") Object.assign(l, { theme: d.theme, tone: d.tone, paper: d.paper, pattern: d.pattern, mode: d.mode });
    else if (group === "frame") { l.frame = d.frame; l.annotations = true; } else (l as any)[group] = (d as any)[group]; });
  const auto = videoDefaults(W, H);

  return (
    <main className="wrap st">
      <header className="st-h">
        <div><h1>Studio</h1><p>Set the type, size and motion of a chart before you record it, then render it on your machine.</p></div>
        <label className="st-pick"><span>Chart</span>
          <select value={meta.id} onChange={(e) => nav(`/studio/${e.target.value}${location.search}`)}>
            {FAMILIES.map((f) => <optgroup key={f.id} label={f.name}>{CHARTS.filter((c) => c.family === f.id).map((c) => <option key={c.id} value={c.id}>{c.name}{c.tier === "pro" ? " (Pro)" : ""}</option>)}</optgroup>)}
          </select></label>
      </header>
      {boot.errors.length > 0 && <p className="st-warn" role="alert">Some of the link's look couldn't be used, so those settings are back to default: {boot.errors.join("; ")}.</p>}

      <div className="st-grid">
        <section className="st-preview" aria-label="Preview">
          <Stage meta={meta} look={look} data={mine} source={own ? (look.frame.citation ? (credit.trim() || "your data") : false) : meta.source} nonce={nonce} play={format !== "png"} onPhysics={setOwn} onSteps={setSteps} />
          <div className="st-bar">
            <span className="st-px"><b>{W} × {H} px</b>{look.frame.watermark && meta.tier === "free" ? " · free charts carry the mark; Pro renders are clean" : ""}</span>
            <span className="cr-spacer" />
            <button type="button" className="cr-chip" onClick={() => { setNonce((n) => n + 1); sound.whoosh(); }}>↻ Replay</button>
            <button type="button" className="cr-chip" onClick={undo} disabled={hist.i === 0} aria-keyshortcuts="Control+Z Meta+Z">Undo</button>
            <button type="button" className="cr-chip" onClick={redo} disabled={hist.i >= hist.stack.length - 1} aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z">Redo</button>
          </div>
          {RM && <p className="st-note">Your system asks for reduced motion, so the preview shows the finished chart. The video still moves at the speed you set.</p>}
        </section>

        <div className="st-panel">
          <div className="st-presets" role="group" aria-label="Presets"><span className="st-l">Presets</span>
            {STUDIO_PRESETS.map((p) => <button key={p.name} type="button" className="cr-chip" onClick={() => { edit(p.set); sound.chime(); }}>{p.name}</button>)}</div>

          <Group title="Look" onReset={() => reset("look")}>
            <Select id="theme" label="Theme" value={look.theme} options={PRESETS.map((p) => [p, p])} onChange={(v) => edit((l) => { l.theme = v; })} />
            <Seg label="Tone" value={look.tone} options={[["soft", "Soft"], ["bold", "Bold"]]} onChange={(v) => edit((l) => { l.tone = v as Look["tone"]; if (l.paper !== "own") l.paper = v === "bold" ? "frost" : "warm"; })} />
            <Select id="paper" label="Paper" value={look.paper} options={[...PAPERS.map((p) => [p.name, p.label] as [string, string]), ["own", "Theme's own"]]} onChange={(v) => edit((l) => { l.paper = v as Look["paper"]; })} />
            <Select id="pattern" label="Pattern" value={look.pattern} options={PATTERNS.map((p) => [p, PATTERN_LABEL[p]])} onChange={(v) => edit((l) => { l.pattern = v as Look["pattern"]; })} />
            <Seg label="Mode" value={look.mode} options={[["dark", "Dark"], ["light", "Light"]]} onChange={(v) => edit((l) => { l.mode = v as Look["mode"]; })} />
          </Group>

          <Group title="Text" onReset={() => reset("text")}>
            <Slider id="t-title" label="Title size" unit="px" min={16} max={160} step={1} value={look.text.title} auto={Math.round(auto.title * RENDER_DPR)} onChange={(v) => edit((l) => { l.text.title = v; }, "t-title")} />
            <Slider id="t-sub" label="How-to-read size" unit="px" min={10} max={80} step={1} value={look.text.subtitle} auto={Math.round(auto.subtitle * RENDER_DPR)} onChange={(v) => edit((l) => { l.text.subtitle = v; }, "t-sub")} />
            <Slider id="t-lab" label="Labels and ticks" unit="×" min={0.5} max={3} step={0.05} value={look.text.labels} onChange={(v) => edit((l) => { l.text.labels = v ?? 1; }, "t-lab")} />
            <Slider id="t-val" label="Values" unit="×" min={0.5} max={3} step={0.05} value={look.text.values} onChange={(v) => edit((l) => { l.text.values = v ?? 1; }, "t-val")} />
            <Slider id="t-big" label="Big numbers" unit="×" min={0.5} max={3} step={0.05} value={look.text.big} onChange={(v) => edit((l) => { l.text.big = v ?? 1; }, "t-big")} />
            {(["title", "labels", "values"] as const).map((k) => (
              <Select key={k} id={`w-${k}`} label={`${k === "title" ? "Title" : k === "labels" ? "Label" : "Value"} weight`} value={String(look.text.weights[k] ?? "")}
                options={[["", "Theme's"], ...WEIGHTS.map((w) => [String(w), `${w}${w === 400 ? " regular" : w === 700 ? " bold" : ""}`] as [string, string])]}
                onChange={(v) => edit((l) => { l.text.weights[k] = v ? +v : null; })} />))}
            {(["display", "body", "hand"] as const).map((r) => (
              <Select key={r} id={`f-${r}`} label={r === "display" ? "Title font" : r === "body" ? "Label font" : "Note font"} value={look.text.fonts[r]}
                options={[["", "Tone's own"], ...FONTS.filter((f) => f.roles.includes(r)).map((f) => [f.name, f.name] as [string, string])]}
                onChange={(v) => edit((l) => { l.text.fonts[r] = v; })} />))}
            <Slider id="t-eye" label="Eyebrow spacing" unit="em" min={0} max={0.6} step={0.01} value={look.text.eyebrowSpacing} auto={0.18} onChange={(v) => edit((l) => { l.text.eyebrowSpacing = v; }, "t-eye")} />
          </Group>

          <Group title="Frame" onReset={() => reset("frame")}>
            <Select id="size" label="Output size" value={SIZES.find((s) => s.size === look.frame.size)?.size ?? "custom"}
              options={[...SIZES.map((s) => [s.size, `${s.label} · ${s.size.replace("x", "×")}`] as [string, string]), ["custom", "Custom"]]}
              onChange={(v) => edit((l) => { if (v !== "custom") l.frame.size = v; else if (SIZES.some((s) => s.size === l.frame.size)) l.frame.size = "1200x1200"; })} />
            {!SIZES.some((s) => s.size === look.frame.size) && <SizeFields w={W} h={H} onChange={(w, h) => edit((l) => { l.frame.size = `${w}x${h}`; }, "size")} />}
            <Slider id="pad" label="Padding" unit="px" min={0} max={240} step={2} value={look.frame.padding} auto={Math.round(auto.padding * RENDER_DPR)} onChange={(v) => edit((l) => { l.frame.padding = v; }, "pad")} />
            <Slider id="rad" label="Corner radius" unit="px" min={0} max={120} step={2} value={look.frame.radius} onChange={(v) => edit((l) => { l.frame.radius = v ?? 0; }, "rad")} />
            <fieldset className="st-toggles"><legend>Show</legend>
              <Toggle label="Title" on={look.frame.title} set={(v) => edit((l) => { l.frame.title = v; })} />
              <Toggle label="How to read" on={look.frame.howToRead} set={(v) => edit((l) => { l.frame.howToRead = v; })} />
              <Toggle label="Eyebrow" on={look.frame.eyebrow} set={(v) => edit((l) => { l.frame.eyebrow = v; })} />
              <Toggle label="Annotations" on={look.annotations} set={(v) => edit((l) => { l.annotations = v; })} />
              <Toggle label="Legend" on={look.frame.legend} set={(v) => edit((l) => { l.frame.legend = v; })} />
              <Toggle label="Source line" on={look.frame.citation || !own} disabled={!own} why="source-why" set={(v) => edit((l) => { l.frame.citation = v; })} />
              <Toggle label="Detail strip (web)" on={look.frame.detail} set={(v) => edit((l) => { l.frame.detail = v; })} />
              <Toggle label="Watermark preview" on={look.frame.watermark} set={(v) => edit((l) => { l.frame.watermark = v; })} />
            </fieldset>
            {!own && <p className="st-note" id="source-why">The source line stays on the example's data: its licence asks for the credit. Paste your own rows to drop it.</p>}
          </Group>

          <Group title="Motion and sound" onReset={() => reset("motion")}>
            <Slider id="speed" label="Speed" unit="×" min={0.25} max={3} step={0.05} marks={[0.5, 1, 1.5, 2]} value={look.motion.speed} onChange={(v) => edit((l) => { l.motion.speed = v ?? 1; }, "speed")} />
            <Toggle label="Sound in the video" on={look.motion.sound} set={(v) => { edit((l) => { l.motion.sound = v; }); sound.on = v; }} />
            <div className="st-row st-inline">
              <Select id="sset" label="Sound set" value={look.motion.soundTheme} options={SOUND_THEMES.map((s) => [s, s === "auto" ? "Auto (tone)" : s[0].toUpperCase() + s.slice(1)])} onChange={(v) => edit((l) => { l.motion.soundTheme = v as Look["motion"]["soundTheme"]; })} />
              <Select id="slevel" label="Loudness" value={look.motion.soundLevel} options={SOUND_LEVELS.map((s) => [s, { ambient: "Ambient (under a voice-over)", soft: "Soft", normal: "Normal" }[s]])} onChange={(v) => edit((l) => { l.motion.soundLevel = v as Look["motion"]["soundLevel"]; })} />
            </div>
            <Slider id="svol" label="Volume" unit="×" min={0} max={1} step={0.05} marks={[0.5]} value={look.motion.soundVolume} onChange={(v) => edit((l) => { l.motion.soundVolume = v ?? 1; }, "svol")} />
            <div className="st-row st-inline">
              <button type="button" className="cr-chip" onClick={() => { const t = look.motion.soundTheme === "auto" ? look.tone : look.motion.soundTheme; const p = (soundLib as any).previewSound; if (p) p("highlight", t); else { const was = sound.on; sound.on = true; sound.chime(); sound.on = was; } }}>Hear it</button>
            </div>
          </Group>

          <Group title="Feel" onReset={() => reset("feel")}>
            <Seg label="Preset" value={look.feel.preset} options={FEELS.map((f) => [f, FEEL[f].label])} onChange={(v) => edit((l) => { setFeel(l, v as FeelName); })} />
            <Slider id="fe-spring" label="Springiness" unit="" min={0} max={1} step={0.05} value={look.feel.springiness} onChange={(v) => edit((l) => { l.feel.springiness = v ?? 0; l.feel.preset = l.feel.springiness > 0 ? "lively" : "calm"; }, "fe-spring")} />
            <Toggle label="Hover" on={look.feel.hover} set={(v) => edit((l) => { l.feel.hover = v; })} />
            <p className="st-note">{RM ? "Your system asks for reduced motion, so this preview stays Calm. " : ""}Calm is still; Lively settles on a soft spring.{meta.physics?.length ? " With Lively, once the chart settles, grab and fling a ball, or double-tap to shake it." : ""} Hover: a mark leans and swells a little under the pointer.</p>
          </Group>

          <AddonsGroup meta={meta} look={look} edit={edit} />
          {meta.physics?.length ? <PhysicsGroup keys={meta.physics} look={look} own={own_} edit={edit} /> : null}

          <Group title="Data" onReset={clearData} resetLabel="Use the example">
            <p className="st-note">Paste CSV with a header line, or JSON, with the fields <code>{meta.fields.map((f) => f.name).join(", ")}</code>. It stays in this browser.</p>
            <label className="st-l" htmlFor="paste">Your rows</label>
            <textarea id="paste" rows={5} spellCheck={false} value={paste} onChange={(e) => setPaste(e.target.value)} aria-describedby="paste-msg" placeholder={`${meta.fields.map((f) => f.name).join(",")}\n…`} />
            <div className="st-row st-inline">
              <button type="button" className="cr-chip" onClick={usePaste} disabled={!paste.trim()}>Use these rows</button>
              {own && <button type="button" className="cr-chip" onClick={() => download(Array.isArray(mine) ? "rows.csv" : "rows.json", rowsCsv, "text/plain")}>Download {Array.isArray(mine) ? "rows.csv" : "rows.json"}</button>}
            </div>
            <div id="paste-msg" aria-live="polite">
              {parsed?.errors.length ? <ul className="st-err">{parsed.errors.map((e) => <li key={e}>{e}</li>)}</ul> : own ? <p className="st-ok">Showing your {parsed?.rows} rows.</p> : null}
              {parsed?.warnings.map((w) => <p key={w} className="st-note">{w}</p>)}
            </div>
            {own && <label className="st-row"><span className="st-l">Credit line</span><input type="text" value={credit} onChange={(e) => setCredit(e.target.value)} placeholder="Source: your data" /></label>}
          </Group>
        </div>

        <section className="st-get" aria-labelledby="get-h">
          <h2 id="get-h">Get it</h2>
          <Seg label="Format" value={format} options={[["mp4", "MP4 video"], ["gif", "GIF"], ["png", "PNG image"]]} onChange={(v) => setFormat(v as "mp4" | "gif" | "png")} />
          {sizeWarn && <p className="st-warn" role="status">{sizeWarn}</p>}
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
        </section>
      </div>
    </main>
  );
}

// ---------- the preview: the chart at the output's real CSS size (as a render draws it), scaled to fit ----------
// play: step through the chart's Play steps after its entry motion, as an MP4 render does (a PNG is the resting chart)
function Stage({ meta, look, data, source, nonce, play, onPhysics, onSteps }: { meta: ChartMeta; look: Look; data: unknown; source: ChartMeta["source"] | string | false; nonce: number; play: boolean; onPhysics?: (own: PhysicsValues) => void; onSteps?: (n: number) => void }) {
  const physKey = (meta.physics?.length ? JSON.stringify(look.physics) : "") + JSON.stringify(look.feel); // a physics or feel change re-runs the chart
  const [W, H] = parseSize(look.frame.size) ?? [1080, 1920], w = W / RENDER_DPR, h = H / RENDER_DPR, d = videoDefaults(w, h);
  const box = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null), handle = useRef<LookHandle | null>(null), lookRef = useRef(look);
  const [room, setRoom] = useState({ w: 600, h: 700 }); lookRef.current = look;
  useLayoutEffect(() => { const el = box.current!; const on = () => setRoom({ w: el.clientWidth, h: innerWidth < 900 ? innerHeight * 0.62 : innerHeight - 200 });
    on(); const ro = new ResizeObserver(on); ro.observe(el); addEventListener("resize", on); return () => { ro.disconnect(); removeEventListener("resize", on); }; }, []);
  const k = Math.min(room.w / w, Math.max(240, room.h) / h);
  const refit = () => requestAnimationFrame(() => { if (frame.current) fitToFrame(frame.current); });
  const siteKey = [look.theme, look.tone, look.paper, look.pattern, look.mode].join();
  useEffect(() => {
    let dead = false, stop = () => {};
    loadChart(meta.id).then((m) => { if (dead || !m || !frame.current) return; const el = frame.current;
      stop = mount(el, m.render, { meta, data: data ?? m.data, source, autoplay: play ? { after: () => new Promise((r) => setTimeout(r, 1600)), every: 700 } : undefined,
        physics: lookRef.current.physics, onPhysics, feel: lookRef.current.feel, addons: lookRef.current.addons });
      handle.current = applyLook(el, lookRef.current, { dpr: RENDER_DPR, video: true });
      if (play) onSteps?.(+(el.dataset.steps || 0));
      refit(); document.fonts?.ready.then(refit); });
    return () => { dead = true; handle.current?.stop(); handle.current = null; stop(); };
  }, [meta, data, source, look.frame.size, siteKey, nonce, play, physKey, JSON.stringify(look.addons)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!handle.current) return; handle.current.update(look); refit(); document.fonts?.ready.then(refit); }, [look]); // eslint-disable-line react-hooks/exhaustive-deps
  const vars = { width: w, height: h, transform: `scale(${k})`, "--st-p": `${d.padding}px`, "--st-t": `${d.title}px`, "--st-s": `${d.subtitle}px`, "--st-gap": `${d.gap}px`, "--st-markw": look.frame.watermark ? "204px" : "32px" } as React.CSSProperties;
  return (
    <div ref={box} className="st-stagebox">
      <div className="st-fit" style={{ width: w * k, height: h * k }} role="img" aria-label={`Preview at ${W} by ${H} pixels, shown at ${Math.round(k * 100 / RENDER_DPR)}%`}>
        <div className="st-canvas" style={vars}>
          <div ref={frame} />
          {look.frame.watermark && <div className="st-mark" aria-hidden="true"><i />Made with Chartreuse</div>}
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
      e.preventDefault(); e.stopPropagation(); setDraft({ at: m.at, text: "{label}: {value}" }); setPicking(false); sound.chime(); };
    document.addEventListener("click", on, true); return () => document.removeEventListener("click", on, true); }, [picking]);
  const pickWords = () => { const sel = getSelection(), t = document.querySelector(".st-canvas .cr-title");
    const w = sel && t && sel.anchorNode && t.contains(sel.anchorNode) ? sel.toString().trim() : ""; setWords(w || under?.words || ""); };
  return (
    <Group title="Add-ons" onReset={() => { edit((l) => { l.addons = null; }); setDraft(null); setWords(null); }} resetLabel="Chart's own">
      <p className="st-note">A callout points at one data point with a note; an underline marks the title's key words in a theme colour. Write notes from the chart's own data: <code>{"{label}"}</code> and <code>{"{value}"}</code> quote the mark.</p>
      <div className="st-addon">
        <span className="st-l">Callout</span>
        {callout && !draft && <span className="st-px">{callout.text.replace("{label}", String(callout.at)).replace("{value}", "…")} <i>at {String(callout.at)}</i></span>}
        <button type="button" className="cr-chip" aria-pressed={picking} onClick={() => { setPicking(!picking); setDraft(null); }}>{picking ? "Click a mark in the preview…" : callout ? "Move callout" : "Add callout"}</button>
        {callout && <button type="button" className="cr-chip" onClick={() => put("callout", null)}>Remove</button>}
      </div>
      {picking && points.length > 0 && <Select id="ad-point" label="Or pick a point" value="" options={[["", "Choose…"], ...points.map((p) => [p.label, `${p.label}: ${p.value}`] as [string, string])]} onChange={(v) => { if (v) { setDraft({ at: v, text: "{label}: {value}" }); setPicking(false); } }} />}
      {draft && <div className="st-addon">
        <label className="st-l" htmlFor="ad-text">Note at {draft.at}</label>
        <input id="ad-text" type="text" maxLength={120} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
        <button type="button" className="cr-chip" disabled={!draft.text.trim()} onClick={() => { put("callout", { type: "callout", at: draft.at, text: draft.text.trim() }); setDraft(null); sound.chime(); }}>Save</button>
      </div>}
      <div className="st-addon">
        <span className="st-l">Underline</span>
        {under && words == null && <span className="st-px">“{under.words}”</span>}
        <button type="button" className="cr-chip" onMouseDown={(e) => e.preventDefault()} onClick={pickWords} title="Select words in the title first, then press">Underline</button>
        {under && <button type="button" className="cr-chip" onClick={() => { put("underline", null); setWords(null); }}>Remove</button>}
      </div>
      {words != null && <div className="st-addon">
        <label className="st-l" htmlFor="ad-words">Words</label>
        <input id="ad-words" type="text" maxLength={80} value={words} onChange={(e) => setWords(e.target.value)} />
        {!meta.title.toLowerCase().includes(words.trim().toLowerCase()) && <span className="st-warn">not in the title</span>}
      </div>}
      {(words != null || under) && <div className="st-addon" role="group" aria-label="Underline colour">
        <span className="st-l">Colour</span>
        {[0, 1, 2, 3, 4, 5].map((i) => <button key={i} type="button" className="cr-chip" aria-label={`Theme colour ${i + 1}`} aria-pressed={(under?.ink ?? 0) === i && words == null}
          style={{ width: 28, height: 28, padding: 0, borderRadius: 999, background: `var(--c${i + 1})` }}
          onClick={() => { const w = (words ?? under?.words ?? "").trim(); if (!w || !meta.title.toLowerCase().includes(w.toLowerCase())) return; put("underline", { type: "underline", words: w, in: "title", ink: i }); setWords(null); sound.chime(); }} />)}
      </div>}
    </Group>
  );
}

// ---------- physics (charts with meta.physics): only the settings the chart reads; a change re-runs the drop ----------
function PhysicsGroup({ keys, look, own, edit }: { keys: PhysicsKey[]; look: Look; own: PhysicsValues | null; edit: (fn: (l: Look) => void, key?: string) => void }) {
  const set = (k: PhysicsKey, v: number | null) => edit((l) => { (l.physics as Record<PhysicsKey, number | null>)[k] = PHYSICS[k].own ? v : v ?? 1; }, `ph-${k}`);
  return (
    <Group title="Physics" onReset={() => edit((l) => { l.physics = defaultLook().physics; })}>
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
      <div className="st-gh"><h2 id={id}>{title}</h2><button type="button" className="st-reset" onClick={() => { onReset(); sound.tick(); }} aria-label={`${resetLabel}: ${title}`}>{resetLabel}</button></div>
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
function Select({ id, label, value, options, onChange }: { id: string; label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (<div className="st-row"><label htmlFor={id}>{label}</label><select id={id} value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>);
}
function Seg({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (<div className="st-row"><span className="st-lab" id={`seg-${label}`}>{label}</span><div className="st-seg" role="group" aria-labelledby={`seg-${label}`}>
    {options.map(([v, l]) => <button key={v} type="button" className="cr-chip" aria-pressed={value === v} onClick={() => { onChange(v); sound.tick(); }}>{l}</button>)}</div></div>);
}
// why: the id of the text that says why it is off
function Toggle({ label, on, set, disabled, why }: { label: string; on: boolean; set: (v: boolean) => void; disabled?: boolean; why?: string }) {
  return (<label className="st-tog"><input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => set(e.target.checked)} aria-describedby={disabled ? why : undefined} /><span>{label}</span></label>);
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
