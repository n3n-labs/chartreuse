import { install, PRELAUNCH } from "../lib/launch";
import { track } from "../lib/track";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loadChart } from "../lib/registry";
import { makeCtx, fmt } from "../lib/ctx";
import { cite, citeText } from "../lib/cite";
import { toTables, tableHtml } from "../lib/table";
import { sound, soundLocked, onUnlock } from "../lib/sound";
import { MuteButton } from "./MuteButton";
import { savePng } from "../lib/snapshot";
import { FAMILIES, LABELS, labelsOf, type ChartMeta, type Detail } from "../lib/types";

const famName = (id: string) => FAMILIES.find((f) => f.id === id)?.name ?? id;
// each card wears its family's ink (the dot, and the border on hover)
const famInk = (id: string) => `var(--c${(Math.max(0, FAMILIES.findIndex((f) => f.id === id)) % 6) + 1}-line, var(--c${(Math.max(0, FAMILIES.findIndex((f) => f.id === id)) % 6) + 1}))`;
const SPEEDS = [1, 2, 0.5]; // the Play speed chip cycles through these
// a click on a card goes to the chart's page, unless it lands on a control, a link or the drawing (marks have their own taps)
const OWN_CLICK = "a, button, input, select, textarea, label, summary, details, output, .cr-viz, .cr-table, .cr-ctl, .cr-bar, .cr-cite, .cr-mob-note";

// "Works on mobile" / "Adapts to mobile" / "Not recommended for mobile" (docs/mobile.md); the reason shows on hover, focus or tap
const MOB = { works: "Works on mobile", adapts: "Adapts to mobile", desktop: "Not recommended for mobile" } as const;
function MobileLabel({ meta }: { meta: ChartMeta }) {
  const [open, setOpen] = useState(false), fit = meta.mobile!, label = MOB[fit], ok = fit !== "desktop";
  const note = `${meta.mobileNote ?? ""}${meta.ratios?.length ? ` Video formats: ${meta.ratios.join(", ")} (best ${meta.bestRatio}).` : ""}`.trim();
  return <><button type="button" className="cr-mob" data-ok={ok} title={note} aria-expanded={open} aria-label={`${label}: ${note}`} onClick={() => setOpen(!open)}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5" />{ok ? <path d="m9.5 12 2 2 3-3.5" /> : <path d="m10 10 4 4m0-4-4 4" />}</svg>{label}</button>
    {open && <span className="cr-mob-note" role="note">{note}</span>}</>;
}

// only where the page asks with `labels`: All charts and chart pages, never the home page (Neha, 14 Dec)
// the card's labels as quiet words after the family (mobile has its own button): "Physics · Gravity · ASMR"
const LABEL_BY_ID = Object.fromEntries(LABELS.map((l) => [l.id, l]));
function CardLabels({ meta }: { meta: ChartMeta }) {
  const ls = labelsOf(meta).filter((l) => l !== "mobile");
  return ls.length ? <span className="cr-labels">{ls.map((l) => <span key={l} title={l === "interactive" && meta.interactive?.length ? `Interactive: ${meta.interactive.join(", ")}` : LABEL_BY_ID[l].blurb}>{LABEL_BY_ID[l].name}</span>)}</span> : null;
}

// One chart, live. `compact` is the card in a grid (rendered only once near the viewport); full is the chart's own page.
// `data` (optional) draws the chart with other rows than its example, e.g. the home page's data for today.
// Copies the install command for this chart (cards only; the chart page has its own "Get the code").
// Before launch the command doesn't work yet, so the card links to the chart's own "Get the code" instead.
function InstallChip({ id, showcase }: { id: string; showcase: boolean }) {
  const [done, setDone] = useState(false), cmd = install(id);
  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => setDone(false), 1400);
    return () => clearTimeout(timer);
  }, [done]);
  const copy = async () => {
    const props = { chart_id: id, where: showcase ? "hero" : "card", method: "cli" };
    try { await navigator.clipboard.writeText(cmd); }
    catch { track("clipboard.failed", props); window.prompt("Copy the install command", cmd); return; }
    setDone(true);
    track("install.copied", props);
  };
  if (PRELAUNCH) return <Link className="cr-chip" to={`/charts/${id}`} title="Get the code for this chart">Get code</Link>;
  return <button type="button" className="cr-chip" title={`Copy: ${cmd}`} aria-label={`Copy the install command, ${cmd}`} onClick={copy}>{done ? "Copied" : "Install"}</button>;
}
export function ChartFrame({ meta, compact = false, eager = false, data: given, showcase = false, autoplay = false, labels = false }: { meta: ChartMeta; compact?: boolean; eager?: boolean; data?: unknown; showcase?: boolean; autoplay?: boolean; labels?: boolean }) {
  const host = useRef<HTMLDivElement>(null), viz = useRef<HTMLDivElement>(null), ctl = useRef<HTMLDivElement>(null), credit = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<unknown>(undefined), [table, setTable] = useState(false);
  const tableMarkup = useMemo(() => (table && data !== undefined ? tableHtml(toTables(data, meta), `${meta.title}. ${citeText(meta.source)}`, fmt, { more: `/charts/${meta.id}.data.json` }) : ""), [table, data, meta]);
  const [near, setNear] = useState(!compact || eager), [detail, setDetail] = useState<Detail>(null), [err, setErr] = useState<string | null>(null);
  const [play, setPlay] = useState<{ steps: number; onStep: (i: number) => void; labels?: string[] } | null>(null);
  const [step, setStep] = useState(0), [playing, setPlaying] = useState(false), [nonce, setNonce] = useState(0), [speed, setSpeed] = useState(1), [saving, setSaving] = useState(false);
  // sound was locked when this card drew (no click on the page yet): the first click anywhere replays it if it's in view
  useEffect(() => { if (!soundLocked()) return; return onUnlock(() => { const r = host.current?.getBoundingClientRect(); if (r && r.bottom > 0 && r.top < innerHeight) setNonce((n) => n + 1); }); }, []);
  const nav = useNavigate();

  // render when near the viewport: an IntersectionObserver, plus a position check on mount and on scroll (some embedded
  // or background views never deliver observer callbacks)
  useEffect(() => { if (near || !host.current) return; const el = host.current;
    const close = () => { const r = el.getBoundingClientRect(); return r.top < innerHeight + 400 && r.bottom > -400; };
    if (close()) { setNear(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setNear(true); }, { rootMargin: "400px" }); io.observe(el);
    const on = () => { if (close()) setNear(true); }; addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { io.disconnect(); removeEventListener("scroll", on); removeEventListener("resize", on); }; }, [near]);
  useEffect(() => {
    if (!near || !viz.current || !ctl.current || !credit.current) return; let cleanup: void | (() => void), stop = () => {}; let dead = false;
    viz.current.innerHTML = ""; ctl.current.innerHTML = ""; setDetail(null); setPlay(null); setStep(0); setErr(null);
    const cr = cite(credit.current, meta.source); // the source line: blooms in once the chart's entry motion settles
    loadChart(meta.id).then((m) => { if (dead || !m || !viz.current || !ctl.current) return; const rows = given === undefined ? m.data : given; setData(rows);
      try { const ctx = makeCtx(viz.current, ctl.current, meta, rows, { setDetail, setPlay }); const v = viz.current; stop = (ctx as unknown as { _stop: () => void })._stop; ctx.onEnter(() => cr.play(v)); cleanup = m.render(ctx); }
      catch (e) { console.error(meta.id, e); setErr(String((e as Error).message || e)); cr.play(); } });
    return () => { dead = true; stop(); cr.destroy(); if (typeof cleanup === "function") cleanup(); };
  }, [near, meta, nonce, given]);
  // autoplay (the home hero): plays and loops on its own, unless the reader prefers less motion
  useEffect(() => { if (autoplay && play && !matchMedia("(prefers-reduced-motion: reduce)").matches) { const t = setTimeout(() => setPlaying(true), 1200); return () => clearTimeout(t); } }, [autoplay, play]);
  // Stop the clock while hidden. Drawing outside a React state updater also avoids duplicate frames in Strict Mode.
  useEffect(() => {
    if (!playing || !play) return;
    let timer: number | undefined;
    const tick = () => {
      if (document.hidden) return;
      if (step + 1 >= play.steps && !autoplay) { setPlaying(false); return; }
      const next = step + 1 >= play.steps ? 0 : step + 1;
      play.onStep(next);
      setStep(next);
    };
    const schedule = () => {
      window.clearTimeout(timer);
      if (!document.hidden) timer = window.setTimeout(tick, 700 / speed);
    };
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", schedule); };
  }, [playing, play, speed, step, autoplay]);

  const say = () => sound.speak(detail ? `${detail.label}: ${detail.value}. ${detail.note ?? ""}` : `${meta.title}. ${meta.howToRead}`);
  const open = (e: React.MouseEvent) => { if (!compact || e.defaultPrevented || (e.target as Element).closest(OWN_CLICK) || getSelection()?.toString()) return;
    if (e.metaKey || e.ctrlKey) window.open(`/charts/${meta.id}`, "_blank"); else nav(`/charts/${meta.id}`); };
  const png = async () => { if (!viz.current || saving) return; setSaving(true); try { await savePng(viz.current, meta.id); } catch (e) { console.error(meta.id, e); } finally { setSaving(false); } };
  return (
    <article ref={host} className={compact ? "cr-card" : "cr-frame"} data-family={meta.family} data-id={compact ? meta.id : undefined} style={{ "--card-ink": famInk(meta.family) } as React.CSSProperties} onClick={open}
      onPointerEnter={autoplay ? () => setPlaying(false) : undefined} onPointerLeave={autoplay && play && !matchMedia("(prefers-reduced-motion: reduce)").matches ? () => setPlaying(true) : undefined}>
      <header className="cr-head">
        <div className="cr-eyebrow"><span className="cr-dot" data-f={meta.family} />{compact ? <Link to={`/charts/${meta.id}`} className="cr-name">{meta.name}</Link> : <span className="cr-name">{meta.name}</span>}<span className="cr-fam">{famName(meta.family)}</span>{meta.mobile && <MobileLabel meta={meta} />}{labels && <CardLabels meta={meta} />}</div>
        <h3 className="cr-title">{meta.title}</h3>
        <p className="cr-sub">{meta.howToRead}</p>
      </header>
      {meta.mobile === "desktop" && <p className="cr-wide-note">Best on a wider screen: scroll sideways, turn your phone, or open the Table.</p>}
      <div ref={viz} className={meta.mobile === "desktop" ? "cr-viz cr-wide" : "cr-viz"} hidden={table} />
      {table && <div className="cr-table" role="region" tabIndex={0} aria-label={`Data table: ${meta.title}`} dangerouslySetInnerHTML={{ __html: tableMarkup }} />}
      {err && <p className="cr-err">This chart couldn't draw: {err}</p>}
      <div ref={credit} className="cr-cite" />
      <div ref={ctl} className="cr-ctl" />
      {/* the readout keeps one height whatever it says (Neha, 11 Dec: cards flickered as it went from one line to two):
          a name and value on the first line, the note on the second, each cut with an ellipsis; the full text is its title */}
      <div className="cr-detail" aria-live="polite" title={detail ? [detail.label, detail.value, detail.note].filter(Boolean).join(" · ") : undefined}>
        {detail ? <><div className="cr-d1"><b style={/^[\d\s.,:–\-]+$/.test(detail.label) ? { minWidth: `${(detail.label.length * 0.62).toFixed(2)}em` } : undefined}>{detail.label}</b><span>{detail.value}</span></div><em className="cr-d2">{detail.note || "\u00a0"}</em></>
          : <><div className="cr-d1"><span className="cr-hint">Select a mark to read its value</span></div><em className="cr-d2">{"\u00a0"}</em></>}</div>
      <div className="cr-bar">
        {play && <><button type="button" className="cr-chip cr-playb" onClick={() => { if (!playing && step >= play.steps - 1) { setStep(0); play.onStep(0); } setPlaying(!playing); }}>{playing ? "❚❚ Pause" : "▶ Play"}</button>
          <input type="range" min={0} max={play.steps - 1} value={step} aria-label="Step through the records" onChange={(e) => { const i = +e.target.value; setStep(i); play.onStep(i); }} />
          {play.labels && <output className="cr-step" style={{ minWidth: `${Math.max(...play.labels.map((l) => String(l).length))}ch` }}>{play.labels[step]}</output>}</>}
        {play && <button type="button" className="cr-chip cr-speed" onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])} aria-label={`Play speed ${speed}×, change`} title="Play speed">{speed}×</button>}
        {!compact && <><button type="button" className="cr-chip" aria-pressed={table} onClick={() => { setTable(!table); }}>Table</button>
          <button type="button" className="cr-chip" onClick={say}>Read aloud</button></>}
        {!showcase && <button type="button" className="cr-chip" onClick={() => setNonce(nonce + 1)} aria-label={`Replay ${meta.name}`} title="Replay">↻</button>}
        {!showcase && <MuteButton id={meta.id} name={meta.name} />}
        <span className="cr-bar-end">
          <button type="button" className="cr-chip" onClick={png} disabled={saving || !!err} aria-label={`Save ${meta.name} as a PNG image`} title="Save as a PNG image">PNG</button>
          {compact && <InstallChip id={meta.id} showcase={showcase} />}
          {compact && <Link className="cr-chip" to={`/studio/${meta.id}`} title="Change the look, add your data, export video">Studio ↗</Link>}
        </span>
      </div>
      <details className="cr-fold">
        <summary>Data, source and design</summary>
        <p>{meta.subtitle}.{meta.note ? ` ${meta.note}` : ""}</p>
        <p><b>Use it when:</b> {meta.useWhen.join("; ")}.</p>
        <p><b>Avoid it when:</b> {meta.avoidWhen.join("; ")}.</p>
        <p><b>Motion:</b> {meta.motion} <b>Sound:</b> {meta.sound}</p>
        <p className="cr-src">Source: <a href={meta.source.url} target="_blank" rel="noopener">{meta.source.title}</a> · {meta.source.publisher} · {meta.source.license} · retrieved {meta.source.retrieved}{meta.reference && <> · inspired by <a href={meta.reference.url} target="_blank" rel="noopener">{meta.reference.title}</a> ({meta.reference.author})</>}</p>
        <p className="cr-src"><a href={`/charts/${meta.id}.md`}>Markdown for agents</a> · <a href={`/charts/${meta.id}.json`}>spec</a></p>
      </details>
    </article>
  );
}
