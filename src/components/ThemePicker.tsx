import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { PRESETS, inksOf, patternsOf, swatchBg, useLook, useDark } from "../lib/themeswitch";
import { PAPERS, PATTERNS, type Pattern, type Tone } from "../lib/themegen";
import { sound } from "../lib/sound";
import "../pages/themes.css";

const PATTERN_LABEL: Record<string, string> = { none: "None", "page-dots": "Dots on the page", "card-dots": "Dots in the card", graph: "Graph" };

// The look of every chart: theme, tone, paper and pattern, each independent; the choice restyles the whole site and is
// remembered. `themes={false}` hides the theme row (the Themes page shows themes as cards).
export function ThemePicker({ themes = true }: { themes?: boolean }) {
  const [look, setLook] = useLook(); const dark = useDark();
  const chip = (on: boolean, label: React.ReactNode, onClick: () => void, key: string) => (
    <button key={key} type="button" className="cr-chip" aria-pressed={on} onClick={() => { onClick(); }}>{label}</button>);
  return (
    <div className="cr-look">
      {themes && <div className="cr-picker" role="group" aria-label="Theme"><span className="cr-picker-l">Theme</span>
        {PRESETS.map((p) => chip(look.preset === p, <><span className="cr-sw" aria-hidden="true">{inksOf(p, look.tone, dark ? "dark" : "light").map((c, i) => <i key={i} style={swatchBg(c, patternsOf(p)[i])} />)}</span>{p}</>, () => setLook({ preset: p }), p))}</div>}
      <div className="cr-picker" role="group" aria-label="Tone"><span className="cr-picker-l">Colours</span>
        {(["soft", "bold"] as Tone[]).map((t) => chip(look.tone === t, t === "soft" ? "Soft" : "Bold", () => setLook({ tone: t }), t))}</div>
      <div className="cr-picker" role="group" aria-label="Paper"><span className="cr-picker-l">Paper</span>
        {PAPERS.map((p) => chip(look.paper === p.name, <><span className="cr-paper" aria-hidden="true" style={{ background: p[dark ? "dark" : "light"].surface }} />{p.label}</>, () => setLook({ paper: p.name }), p.name))}
        {chip(look.paper === "", "Theme's own", () => setLook({ paper: "" }), "own")}</div>
      <div className="cr-picker" role="group" aria-label="Pattern"><span className="cr-picker-l">Pattern</span>
        {PATTERNS.map((p) => chip(look.pattern === p, PATTERN_LABEL[p], () => setLook({ pattern: p }), p))}</div>
    </div>
  );
}

// A dropdown whose options can carry a swatch: a button, then a listbox under it (arrow keys, Enter, Escape, click outside).
export type Opt = { value: string; label: string; swatch?: React.ReactNode; hint?: string };
export function Drop({ label, value, options, onPick }: { label: string; value: string; options: Opt[]; onPick: (v: string) => void }) {
  const [open, setOpen] = useState(false), [at, setAt] = useState(0), [right, setRight] = useState(false);
  const box = useRef<HTMLDivElement>(null), list = useRef<HTMLUListElement>(null), id = useId();
  const cur = options.find((o) => o.value === value) ?? options[0];
  useEffect(() => { if (!open) return;
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("pointerdown", off); return () => removeEventListener("pointerdown", off); }, [open]);
  useLayoutEffect(() => { if (!open || !list.current || !box.current) return; // keep the list on screen
    setRight(box.current.getBoundingClientRect().left + list.current.offsetWidth > innerWidth - 12); list.current.focus(); }, [open]);
  const btn = () => box.current?.querySelector("button")?.focus();
  const show = () => { setAt(Math.max(0, options.indexOf(cur))); setOpen(true); };
  const pick = (o: Opt) => { setOpen(false); btn(); if (o.value !== value) { onPick(o.value); } };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setAt((a) => Math.min(options.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((a) => Math.max(0, a - 1)); }
    else if (e.key === "Home" || e.key === "End") { e.preventDefault(); setAt(e.key === "Home" ? 0 : options.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(options[at]); }
    else if (e.key === "Escape") { setOpen(false); btn(); }
    else if (e.key === "Tab") setOpen(false); };
  return (
    <div className="cr-drop" ref={box}>
      <button type="button" className="cr-chip cr-drop-b" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${cur.label}`}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={(e) => { if (e.key === "ArrowDown" && !open) { e.preventDefault(); show(); } }}>
        <span className="cr-drop-l">{label}</span>{cur.swatch}<span>{cur.label}</span>
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && <ul ref={list} className="cr-drop-m" data-right={right} role="listbox" tabIndex={-1} aria-label={label} aria-activedescendant={`${id}-${at}`} onKeyDown={key}>
        {options.map((o, i) => <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={o.value === value} data-at={i === at}
          onPointerEnter={() => setAt(i)} onClick={() => pick(o)}>{o.swatch}<span>{o.label}{o.hint && <small className="cr-drop-h">{o.hint}</small>}</span></li>)}
      </ul>}
    </div>
  );
}

// The look in one row, for the chart grid: a Theme dropdown with ink swatches, a Soft|Bold toggle, a Paper dropdown with
// colour squares and a Pattern dropdown. It wraps onto a second line on a phone. `lead`: controls drawn first in the same row
// (the /charts Type and Aspect ratio filters).
export function LookBar({ lead }: { lead?: React.ReactNode } = {}) {
  const [look, setLook] = useLook(); const mode = useDark() ? "dark" : "light";
  const sw = (p: string) => <span className="cr-sw" aria-hidden="true">{inksOf(p, look.tone, mode).map((c, i) => <i key={i} style={swatchBg(c, patternsOf(p)[i])} />)}</span>;
  const paper = (bg: string) => <span className="cr-paper" aria-hidden="true" style={{ background: bg }} />;
  return (
    <div className="cr-lookbar" role="group" aria-label={lead ? "Filters and look" : "Look of every chart"}>
      {lead}
      <Drop label="Theme" value={look.preset} onPick={(v) => setLook({ preset: v })} options={PRESETS.map((p) => ({ value: p, label: p[0].toUpperCase() + p.slice(1), swatch: sw(p) }))} />
      <div className="cr-seg" role="group" aria-label="Colour tone (not the sound)" title="How strong the chart colours are. Sound has its own sets, Quiet and Bold.">
        <span className="cr-drop-l cr-seg-l">Colours</span>
        {(["soft", "bold"] as Tone[]).map((t) => <button key={t} type="button" aria-pressed={look.tone === t} onClick={() => { if (look.tone !== t) { setLook({ tone: t }); } }}>{t === "soft" ? "Soft" : "Bold"}</button>)}
      </div>
      <Drop label="Paper" value={look.paper} onPick={(v) => setLook({ paper: v })}
        options={[...PAPERS.map((p) => ({ value: p.name, label: p.label, swatch: paper(p[mode].surface) })), { value: "", label: "Theme's own", swatch: paper("var(--surface)") }]} />
      <Drop label="Pattern" value={look.pattern} onPick={(v) => setLook({ pattern: v as Pattern })} options={PATTERNS.map((p) => ({ value: p, label: PATTERN_LABEL[p] }))} />
    </div>
  );
}
