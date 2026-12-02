import { PRESETS, inksOf, useLook, useDark } from "../lib/themeswitch";
import { PAPERS, PATTERNS, type Tone } from "../lib/themegen";
import { sound } from "../lib/sound";
import "../pages/themes.css";

const PATTERN_LABEL: Record<string, string> = { none: "None", "page-dots": "Dots on the page", "card-dots": "Dots in the card", graph: "Graph" };

// The look of every chart: theme, tone, paper and pattern, each independent; the choice restyles the whole site and is
// remembered. `themes={false}` hides the theme row (the Themes page shows themes as cards).
export function ThemePicker({ themes = true }: { themes?: boolean }) {
  const [look, setLook] = useLook(); const dark = useDark();
  const chip = (on: boolean, label: React.ReactNode, onClick: () => void, key: string) => (
    <button key={key} type="button" className="cr-chip" aria-pressed={on} onClick={() => { onClick(); sound.chime(); }}>{label}</button>);
  return (
    <div className="cr-look">
      {themes && <div className="cr-picker" role="group" aria-label="Theme"><span className="cr-picker-l">Theme</span>
        {PRESETS.map((p) => chip(look.preset === p, <><span className="cr-sw" aria-hidden="true">{inksOf(p, look.tone, dark ? "dark" : "light").map((c, i) => <i key={i} style={{ background: c }} />)}</span>{p}</>, () => setLook({ preset: p }), p))}</div>}
      <div className="cr-picker" role="group" aria-label="Tone"><span className="cr-picker-l">Tone</span>
        {(["soft", "bold"] as Tone[]).map((t) => chip(look.tone === t, t === "soft" ? "Soft" : "Bold", () => setLook({ tone: t }), t))}</div>
      <div className="cr-picker" role="group" aria-label="Paper"><span className="cr-picker-l">Paper</span>
        {PAPERS.map((p) => chip(look.paper === p.name, <><span className="cr-paper" aria-hidden="true" style={{ background: p[dark ? "dark" : "light"].surface, borderColor: p[dark ? "dark" : "light"].paper }} />{p.label}</>, () => setLook({ paper: p.name }), p.name))}
        {chip(look.paper === "", "Theme's own", () => setLook({ paper: "" }), "own")}</div>
      <div className="cr-picker" role="group" aria-label="Pattern"><span className="cr-picker-l">Pattern</span>
        {PATTERNS.map((p) => chip(look.pattern === p, PATTERN_LABEL[p], () => setLook({ pattern: p }), p))}</div>
    </div>
  );
}
