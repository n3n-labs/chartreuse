import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CHARTS } from "../lib/registry";
import { CHART_COUNT } from "../lib/count";
import { forgivingSearch } from "../lib/forgive";
import { sound, onSound } from "../lib/sound";
import { isMuted, onMute, setMuted } from "../lib/soundgate";
import { ChartFrame } from "../components/ChartFrame";
import { trackSearch, track } from "../lib/track";
import { today, type Today } from "../lib/today";
import { PRELAUNCH, GH_LIVE, REPO, ISSUE_BUG, ISSUE_CHART, TODAY_INSTALL, AGENT_PROMPT, install } from "../lib/launch";
import { GitHubMark } from "../components/GitHub";

const TYPED = ["I have weekly counts for a year", "show before and after for each country", "what share each group makes up", "something playful with physics", "a fantasy map of my data", "how big is a trillion", "how people flow through a funnel", "words people use most"];
// The small example buttons under the search, as on the first home page: each one fills the search.
const EXAMPLES = TYPED.slice(0, 6);
// "A few to try": three that cover time, flow and maps, plus one from another kind of data each visit.
const FEATURED = ["sankey", "world-choropleth"];
const PHONE_COUNT = CHARTS.filter(m => m.mobile === "works" || m.mobile === "adapts").length;
const DEMOS = ["bar-race", "ranked-table", "sankey", "archipelago"].map(id => {
  const meta = CHARTS.find(m => m.id === id)!;
  return id === "ranked-table" ? { ...meta, name: "Leaderboard", hints: { ...meta.hints, view: "leaderboard" },
    howToRead: "Rows move down as the strongest earthquake enters the ranking. Bars show magnitude." } : meta;
});
// Phones: one thing per screen. Secondary text folds behind one tap below 640px; desktop shows it all.
const NARROW = "(max-width: 640px)";
function useNarrow() {
  const [n, setN] = useState(() => typeof matchMedia === "function" && matchMedia(NARROW).matches);
  useEffect(() => { const m = matchMedia(NARROW), on = () => setN(m.matches); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, []);
  return n;
}
function More({ label, children }: { label: string; children: React.ReactNode }) {
  return useNarrow() ? <details className="hm-more"><summary className="cr-chip">{label}</summary>{children}</details> : <>{children}</>;
}

// ---------------------------------------------------------------- the bubbles
// Ink bubbles that roam the whole window, bounce off its edges and off each other with a springy squash and stretch, shy away
// a little from the cursor and jump when you type. Click or tap one and it boings away; click empty paper and it blows new ones. Once in a
// while one bubble wears a faint glint ring: only that one can be popped (with a sound): it slows to a stop under the cursor (on a phone it drifts
// slowly) so you can click or tap it. Then it's a while before another turns up.
// Phones: page scroll no longer moves them, a touch only counts as a tap when the finger didn't scroll, and the canvas is sized
// from its own box so every bubble stays round (it was stretched from innerHeight to 100vh when the URL bar hid).
type B = { x: number; y: number; vx: number; vy: number; r: number; c: number; sq: number; sv: number; ax: number; s: number; sgv: number; dead: number; rare?: boolean; hover?: number };
type Drop = { x: number; y: number; vx: number; vy: number; r: number; c: number; life: number };
const INTERACTIVE = "a, button, input, select, textarea, label, summary, details, .cr-card, .cr-frame, .cr-viz, .hm-how, .hm-today, pre, code, .cr-top, footer";

function Bubbles({ pulse }: { pulse: number }) {
  const ref = useRef<HTMLCanvasElement>(null), top = useRef<HTMLCanvasElement>(null); const kick = useRef(0);
  useEffect(() => { kick.current = 1; }, [pulse]);
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext("2d")!, cf = top.current!, gf = cf.getContext("2d")!; let raf = 0, W = 0, H = 0, last = performance.now();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches, coarse = matchMedia("(pointer: coarse)").matches;
    const make = (x: number, y: number, r = 5 + Math.random() * 16, burst = 0): B => { const a = Math.random() * 6.28, sp = 40 + Math.random() * 70 + burst;
      return { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r, c: Math.floor(Math.random() * 6), sq: 0, sv: 0, ax: 0, s: reduced ? 1 : 0, sgv: 0, dead: 0 }; };
    // performance (Neha, 11 Dec: the hero bar race stuttered): the back canvas draws at 1x (soft blobs at 62% opacity look
    // the same) and the rare bubble's canvas is a small square moved with a transform, not a second full-screen layer
    // the drawing size comes from the canvas's own CSS box (100% x 100lvh, which doesn't change when a phone's URL bar hides), and the
    // backing store keeps the same aspect at any pixel ratio, so a circle is drawn as a circle
    // phones draw the back canvas at up to 1.5x (roundness comes from the matching aspect, not the pixel ratio); the pixel ratio is read
    // on every resize so moving to another screen re-sizes it
    const FS = 96; let df = 1;
    const size = () => { df = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight; const bd = W < 700 ? Math.min(1.5, df) : 1;
      cv.width = Math.round(W * bd); cv.height = Math.round(H * bd); g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
      cf.width = cf.height = FS * df; cf.style.width = cf.style.height = `${FS}px`; gf.setTransform(df, 0, 0, df, 0, 0); };
    size();
    const n = W < 640 ? 8 : Math.round(Math.min(34, Math.max(14, (W * H) / 42000))); // calmer on phones
    const bs: B[] = Array.from({ length: n }, () => make(Math.random() * W, Math.random() * H));
    if (import.meta.env.DEV) (window as unknown as { __bubbles: B[] }).__bubbles = bs; // for the bubble check in dev
    const drops: Drop[] = []; const mouse = { x: -1e4, y: -1e4 };
    // the rare poppable one: the first turns up after a few seconds, the next 12 to 20 s after a pop
    let nextRare = performance.now() + 2500;
    const ink = () => { const cs = getComputedStyle(document.documentElement); return [1, 2, 3, 4, 5, 6].map((i) => cs.getPropertyValue(`--c${i}`).trim() || "#888"); };
    let inks = ink(); const mo = new MutationObserver(() => { inks = ink(); }); mo.observe(document.documentElement, { attributes: true });
    const squash = (b: B, nx: number, ny: number, speed: number) => { b.ax = Math.atan2(ny, nx); b.sv += Math.min(0.9, speed / 260); };
    const pop = (b: B) => { b.dead = 1; sound.pop(b.c + 1);
      for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.28 + Math.random() * .3, sp = 120 + Math.random() * 160; drops.push({ x: b.x, y: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 1.5 + Math.random() * b.r * .18, c: b.c, life: 1 }); }
      nextRare = performance.now() + 12000 + Math.random() * 8000;
      setTimeout(() => { const i = bs.indexOf(b); if (i >= 0) bs[i] = make(Math.random() * W, H + 20, b.r); }, 900); };
    // a finger has no hover: touch moves are scrolls, so they never steer the bubbles (a finger left a phantom cursor that kept them squashed)
    const onMove = (e: PointerEvent) => { if (e.pointerType === "touch") return; mouse.x = e.clientX; mouse.y = e.clientY;
      const over = bs.some((b) => b.rare && !b.dead && Math.hypot(b.x - mouse.x, b.y - mouse.y) < b.r + 22);
      document.body.style.cursor = over ? "pointer" : ""; };
    const onLeave = () => { mouse.x = mouse.y = -1e4; };
    let swallow = false; const onClick = (e: MouseEvent) => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } };
    const act = (e: PointerEvent, touch: boolean) => { if (reduced) return; const x = e.clientX, y = e.clientY;
      // the rare one floats above the page, so a click on it pops it wherever it is (and the click stops there); fingers get a bigger target
      const rareHit = bs.find((b) => b.rare && !b.dead && Math.hypot(b.x - x, b.y - y) < b.r + (touch ? 30 : 22));
      if (rareHit) { e.preventDefault(); e.stopPropagation(); swallow = true; setTimeout(() => { swallow = false; }, 600); pop(rareHit); return; }
      if ((e.target as Element).closest?.(INTERACTIVE)) return;
      const hit = bs.find((b) => !b.dead && Math.hypot(b.x - x, b.y - y) < (touch ? Math.max(b.r, 10) + 18 : b.r + 8));
      // any other bubble you click just boings away; empty paper blows a few new ones
      if (hit) { const dx = hit.x - x || 0.1, dy = hit.y - y || -1, d = Math.hypot(dx, dy); hit.vx += (dx / d) * 260; hit.vy += (dy / d) * 260; squash(hit, dx / d, dy / d, 220); sound.tap(x / W); return; } // tap, not tick: tick is a step, and steps are silent
      // empty paper blows new ones for a mouse only: a stray tap or a tap that stops a fling would spawn them on a phone
      if (!touch && bs.length < (W < 640 ? 10 : 60)) { for (let k = 0; k < 3; k++) bs.push(make(x, y, 5 + Math.random() * 10, 120)); sound.tap(x / W); } };
    // a mouse acts on press; a finger acts on lift, and only if it was a tap (no scroll in between), so scrolling never pokes a bubble
    let tap: { x: number; y: number; t: number } | null = null;
    const onDown = (e: PointerEvent) => { if (!e.isPrimary) return; if (e.pointerType === "touch") { tap = { x: e.clientX, y: e.clientY, t: performance.now() }; return; } act(e, false); };
    const onUp = (e: PointerEvent) => { if (!e.isPrimary) return; if (e.pointerType !== "touch" || !tap) return; const ok = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10 && performance.now() - tap.t < 400; tap = null; if (ok) act(e, true); };
    const onCancel = () => { tap = null; };
    // pause while the tab is hidden, and restart the clock so the first frame back doesn't jump
    const onVis = () => { cancelAnimationFrame(raf); if (!document.hidden && !reduced) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    const ro = new ResizeObserver(() => { size(); if (reduced) draw(); }); ro.observe(cv);
    addEventListener("pointermove", onMove, { passive: true }); document.addEventListener("pointerleave", onLeave);
    addEventListener("pointerdown", onDown, true); addEventListener("pointerup", onUp, true); addEventListener("pointercancel", onCancel, true); addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", onVis);
    const MAX = 420;
    const step = (dt: number) => {
      const k = kick.current; kick.current *= 0.9;
      if (!bs.some((b) => b.rare && !b.dead) && performance.now() > nextRare) { const pool = bs.filter((b) => !b.dead && b.r > 10); const b = pool[Math.floor(Math.random() * pool.length)]; if (b) { b.rare = true; b.sv += 0.6; } }
      for (const b of bs) { if (b.dead) continue;
        { const dx = b.x - mouse.x, dy = b.y - mouse.y, dist = Math.hypot(dx, dy);
          if (b.rare) {
            // the rare one waits for you: near the cursor it slows almost to a stop and wobbles, so it can be clicked
            if (dist < b.r + 60) { const keep = Math.pow(0.02, dt); b.vx *= keep; b.vy *= keep; b.hover = 1; if (Math.random() < dt * 3) b.sv += 0.08; } else b.hover = 0;
            // no hover on a phone, so the rare one just drifts slowly enough to tap
            if (coarse) { const v = Math.hypot(b.vx, b.vy); if (v > 40) { b.vx *= 40 / v; b.vy *= 40 / v; } }
          } else {
            // the others shy away a little
            const reach = b.r + 50; if (dist < reach && dist > 0.1) { const f = (reach - dist) * 5; b.vx += (dx / dist) * f * dt; b.vy += (dy / dist) * f * dt; if (dist < b.r + 16) squash(b, dx / dist, dy / dist, 30); } } }
        if (k > 0.3) { b.vy -= 260 * k * dt * (0.5 + Math.random()); }
        // keep everyone gently moving: a floor on speed, a ceiling too
        const sp = Math.hypot(b.vx, b.vy); if (b.hover) { /* resting under the cursor */ } else if (sp < 30) { b.vx *= 1.02; b.vy *= 1.02; if (sp < 1) { b.vx += (Math.random() - .5) * 20; } } if (sp > MAX) { b.vx *= MAX / sp; b.vy *= MAX / sp; }
        if (sp > 140) { b.vx *= 0.985; b.vy *= 0.985; } else { b.vx *= 0.999; b.vy *= 0.999; }
        if (Math.abs(b.vx) < Math.abs(b.vy) * 0.25) b.vx += (b.vx >= 0 ? 1 : -1) * 18 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        // the window's edges: bounce, squash
        if (b.x < b.r) { b.x = b.r; squash(b, 1, 0, Math.abs(b.vx)); b.vx = Math.abs(b.vx) * 0.92; }
        if (b.x > W - b.r) { b.x = W - b.r; squash(b, -1, 0, Math.abs(b.vx)); b.vx = -Math.abs(b.vx) * 0.92; }
        if (b.y < b.r) { b.y = b.r; squash(b, 0, 1, Math.abs(b.vy)); b.vy = Math.abs(b.vy) * 0.92; }
        if (b.y > H - b.r) { b.y = H - b.r; squash(b, 0, -1, Math.abs(b.vy)); b.vy = -Math.abs(b.vy) * 0.92; }
        // springs: the squash wobbles back, and a newborn bubble overshoots to its size
        b.sv += (-170 * b.sq - 9 * b.sv) * dt; b.sq += b.sv * dt; b.sq = Math.max(-0.45, Math.min(0.45, b.sq));
        b.sgv += (190 * (1 - b.s) - 11 * b.sgv) * dt; b.s += b.sgv * dt; }
      // bubbles meet: push apart and bounce
      for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], c = bs[j]; if (a.dead || c.dead) continue;
        const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy), min = a.r + c.r; if (d >= min || d < 0.01) continue;
        const nx = dx / d, ny = dy / d, over = (min - d) / 2; a.x -= nx * over; a.y -= ny * over; c.x += nx * over; c.y += ny * over;
        const rel = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny; if (rel < 0) { const ma = a.r * a.r, mc = c.r * c.r, imp = (-1.9 * rel) / (1 / ma + 1 / mc);
          a.vx -= (imp / ma) * nx; a.vy -= (imp / ma) * ny; c.vx += (imp / mc) * nx; c.vy += (imp / mc) * ny; squash(a, -nx, -ny, -rel * .6); squash(c, nx, ny, -rel * .6); } }
      for (const d of drops) { d.vy += 500 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt * 1.6; }
      for (let i = drops.length - 1; i >= 0; i--) if (drops[i].life <= 0) drops.splice(i, 1);
    };
    const g0 = g;
    let shown = false, faint = false; const heroText = document.querySelector(".hm-hero-text");
    // on a phone the rare one fades while it floats over the wordmark and tagline, so they stay readable
    const fade = (b: B) => { if (W >= 640 || !heroText) return; const r = heroText.getBoundingClientRect();
      const over = b.x + b.r > r.left && b.x - b.r < r.right && b.y + b.r > r.top && b.y - b.r < Math.min(r.bottom, r.top + 140);
      if (over !== faint) { faint = over; cf.style.opacity = over ? ".3" : ""; } };
    const draw = () => { g.clearRect(0, 0, W, H); let rare = false;
      for (const b of bs) { if (b.dead) continue; const r = b.r * Math.max(0, b.s); const g = b.rare ? gf : g0;
        if (b.rare) { rare = true; fade(b); gf.clearRect(0, 0, FS, FS); cf.style.transform = `translate(${(b.x - FS / 2).toFixed(1)}px, ${(b.y - FS / 2).toFixed(1)}px)`; }
        g.save(); if (b.rare) g.translate(FS / 2, FS / 2); else g.translate(b.x, b.y); g.rotate(b.ax); g.scale(1 - b.sq, 1 + b.sq * .8); g.rotate(-b.ax);
        g.globalAlpha = .5; g.fillStyle = inks[b.c]; g.beginPath(); g.arc(0, 0, r, 0, 6.2832); g.fill();
        // a cartoon shine, top left
        g.globalAlpha = .55; g.fillStyle = "#fff"; g.beginPath(); g.ellipse(-r * .38, -r * .4, r * .22, r * .13, -0.7, 0, 6.2832); g.fill();
        if (b.rare) { const t = performance.now() / 1000; g.globalAlpha = .55 + .25 * Math.sin(t * 3); g.strokeStyle = inks[b.c]; g.lineWidth = 1.5; g.setLineDash([2, 4]); g.lineDashOffset = -t * 12;
          g.beginPath(); g.arc(0, 0, r + 5 + Math.sin(t * 3) * 1.5, 0, 6.2832); g.stroke(); g.setLineDash([]);
          g.globalAlpha = .9; g.fillStyle = "#fff"; g.beginPath(); g.arc(r * .3, -r * .55, Math.max(1.2, r * .07), 0, 6.2832); g.fill(); }
        g.restore(); }
      for (const d of drops) { g.globalAlpha = Math.max(0, d.life) * .7; g.fillStyle = inks[d.c]; g.beginPath(); g.arc(d.x, d.y, d.r, 0, 6.2832); g.fill(); }
      g.globalAlpha = 1; if (rare !== shown) { shown = rare; cf.style.display = rare ? "" : "none"; } };
    function loop(t: number) { const dt = Math.min(0.033, (t - last) / 1000); last = t; step(dt); draw(); raf = requestAnimationFrame(loop); }
    if (reduced) draw(); else raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); mo.disconnect(); ro.disconnect(); document.body.style.cursor = ""; removeEventListener("pointermove", onMove); document.removeEventListener("pointerleave", onLeave); removeEventListener("pointerdown", onDown, true); removeEventListener("pointerup", onUp, true); removeEventListener("pointercancel", onCancel, true); removeEventListener("click", onClick, true); document.removeEventListener("visibilitychange", onVis); };
  }, []);
  return <><canvas ref={ref} className="hm-bubbles" aria-hidden="true" /><canvas ref={top} className="hm-bubbles hm-bubbles-top" aria-hidden="true" /></>;
}

// ---------------------------------------------------------------- real world data for today
function DataToday() {
  const [t, setT] = useState<Today | null>(null);
  useEffect(() => { let dead = false; today().then((x) => { if (!dead) setT(x); }); return () => { dead = true; }; }, []);
  return (
    <section className="wrap hm-today hm-sec" aria-labelledby="hm-today-h">
      <div className="hm-today-head">
        <h2 className="sec" id="hm-today-h">Real world data for today</h2>
        <p><span className="sm-hide">Every day this page fetches fresh public data, works out what shape it has, and picks the chart that fits it best.</span><span className="sm-only">Fresh public data, charted for you each day.</span></p>
      </div>
      {t ? <div className="hm-today-grid">
        <ChartFrame meta={t.meta} data={t.data} eager />
        <More label="How it was picked"><ol className="hm-pipe" aria-label="How today's chart was picked">
          <li><span className="hm-live" data-live={t.live}>{t.live ? `Today · ${t.date}` : "Saved copy"}</span></li>
          <li><b>Fetched</b><span>{t.meta.source.publisher}{t.rows ? `, ${t.rows} ${t.rows === 1 ? "row" : "rows"}` : ""}</span></li>
          <li><b>Saw its shape</b><span>{t.why.split(":")[0]}</span></li>
          <li><b>Picked</b><span>{t.meta.name}</span></li>
          {t.note && <li className="hm-pipe-note">{t.note}</li>}
          <li><Link className="cr-chip" to={`/charts/${t.meta.id}`}>About the {t.meta.name.toLowerCase()} →</Link></li>
          <li><span>Use it</span><Install id={t.meta.id} /></li>
        </ol></More>
      </div> : <div className="hm-today-wait" aria-busy="true">Fetching today's data…</div>}
    </section>
  );
}

// ---------------------------------------------------------------- how to use
const SETUPS = [
  { id: "cli", label: "CLI", code: "npx chartreuse add bar-race", today: false },
  { id: "shadcn", label: "shadcn", code: "npx shadcn add https://chartreuse.dev/r/bar-race.json", today: true },
  { id: "mcp", label: "MCP", code: '{ "mcpServers": { "chartreuse": { "command": "npx", "args": ["-y", "chartreuse", "mcp"] } } }', today: false },
  { id: "skill", label: "Skill", code: "npx skills add n3n-labs/chartreuse", today: false },
];
// Install tabs, one copy button each; before launch the routes that need npm say how to install today.
function InstallTabs({ where, id = "bar-race" }: { where: string; id?: string }) {
  const [tab, setTab] = useState(SETUPS[0].id); const s = SETUPS.find((x) => x.id === tab)!;
  const code = s.code.replace("bar-race", id) + (where === "hero" && s.id === "cli" ? " --via home" : "");
  return (<div className="hm-install">
    <div className="hm-tabs" role="tablist" aria-label="Install">{SETUPS.map((x) => <button key={x.id} type="button" role="tab" aria-selected={x.id === tab} className="cr-chip" aria-pressed={x.id === tab} onClick={() => { setTab(x.id); track("install.method_selected", { method: x.id, where, chart_id: id }); }}>{x.label}</button>)}</div>
    <div className="hm-code" role="tabpanel"><pre><code>{code}</code></pre><Copy key={code} text={code} event={["install.copied", { method: s.id, where, chart_id: id }]} /></div>
    {PRELAUNCH && !s.today && <a className="hm-pre" href={TODAY_INSTALL}>Available on npm at launch. Install it today from the registry, or use the shadcn tab →</a>}
  </div>);
}
function Copy({ text, label = "Copy", event }: { text: string; label?: string; event?: [string, Record<string, unknown>] }) {
  const [result, setResult] = useState<"copied" | "manual" | null>(null);
  useEffect(() => {
    if (result !== "copied") return;
    const timer = window.setTimeout(() => setResult(null), 1600);
    return () => clearTimeout(timer);
  }, [result]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); }
    catch { setResult("manual"); if (event) track("clipboard.failed", event[1]); return; }
    setResult("copied");
    if (event) track(...event);
  };
  return <><button type="button" className="cr-chip hm-copy" onClick={copy}>{result === "copied" ? "Copied" : label}</button>
    {result === "manual" && <textarea readOnly aria-label="Copy manually" autoFocus onFocus={e => e.target.select()} value={text} />}</>;
}
// The install command with a copy button; before launch it also points to the way that works today.
// The agent prompt: the pill opens it, and "Copy prompt" sits beside it at the top, so it can be copied without opening it.
export function AgentPrompt() {
  const [open, setOpen] = useState(false);
  return (<div className="hm-agent">
    <div className="hm-agent-row"><button type="button" className="hm-agent-pill" aria-expanded={open} onClick={() => { setOpen(!open); }}><span aria-hidden="true">✦</span>Preview agent prompt</button>
      <Copy text={AGENT_PROMPT} label="Copy prompt" event={["agent_prompt.copied", {}]} /></div>
    {open && <div className="hm-code"><pre><code>{AGENT_PROMPT}</code></pre></div>}
  </div>);
}
export function Install({ id, note = true, agent = false }: { id: string; note?: boolean; agent?: boolean }) {
  return (<div className="hm-install">
    <div className="hm-code"><pre><code><span aria-hidden="true">$ </span>{install(id)}</code></pre><Copy text={install(id)} event={["install.copied", { chart_id: id, where: "home" }]} /></div>
    {note && PRELAUNCH && <a className="hm-pre" href={TODAY_INSTALL}>Available on npm at launch. Install it today from the registry →</a>}
    {agent && <AgentPrompt />}
  </div>);
}
const GH = <GitHubMark />;
export const StarLink = ({ label = "Star on GitHub" }: { label?: string }) => !GH_LIVE ? null : <a className="cr-chip hm-gh" href={REPO} rel="noopener" onClick={() => track("github.star_clicked", { where: "home" })}>{GH}{label}</a>;
function HowTo({ onTry }: { onTry: () => void }) {
  return (
    <section className="wrap hm-how hm-sec sm-hide" aria-labelledby="hm-how-h">
      <h2 className="sec" id="hm-how-h">How to use</h2>
      <p className="hm-lede">From install to a GIF in four steps.</p>
      <ol className="hm-steps">
        <li><b>Install</b><p className="sm-hide">Add a chart to your project as source you own, or give your AI agent the MCP server or the skill so it picks and installs charts itself.</p>
          <InstallTabs where="how-to" /></li>
        <li><b>Describe your data</b><p className="sm-hide">Say what you have in your own words, or tap an example. You get the charts that fit it, each drawn with real public data.</p><button type="button" className="cr-chip" onClick={onTry}>Try the search ↑</button></li>
        <li><b>Make it yours</b><p className="sm-hide">Open the chart in the Studio: paste your rows, then change the look, the type, the speed and the sound.</p><Link className="cr-chip" to="/studio">Open the Studio</Link></li>
        <li><b>Render the GIF</b><p className="sm-hide">Render a GIF, MP4 or PNG on your machine with one command{PRELAUNCH ? " (on npm at launch)" : ""}. The Studio gives you the command and your look. A PNG downloads from any chart.</p><div className="hm-code"><pre><code>npx chartreuse render bar-race --format gif</code></pre><Copy text="npx chartreuse render bar-race --format gif" /></div>{PRELAUNCH && <a className="hm-pre sm-only" href={TODAY_INSTALL}>On npm at launch →</a>}<Link className="cr-chip" to="/studio/bar-race?format=gif">Get the command</Link></li>
      </ol>
      <div className="hm-cta"><StarLink />{GH_LIVE && <><a className="cr-chip" href={ISSUE_CHART} rel="noopener">Request a chart</a><a className="cr-chip" href={ISSUE_BUG} rel="noopener">Report an issue</a></>}<a className="cr-chip" href="/docs/">Read the docs</a></div>
    </section>
  );
}



// ---------------------------------------------------------------- use it from your agent, why not, FAQ
const AGENTS = [
  { name: "Claude Code", how: "The plugin: the skill and the MCP server together.", code: "/plugin marketplace add n3n-labs/chartreuse\n/plugin install chartreuse@chartreuse" },
  { name: "Cursor, Claude Desktop, VS Code, Windsurf", how: "Add the MCP server to your client's MCP config.", code: '{ "mcpServers": { "chartreuse": { "command": "npx", "args": ["-y", "chartreuse", "mcp"] } } }' },
  { name: "Codex, Gemini CLI", how: "Any agent that reads skills.", code: "npx skills add n3n-labs/chartreuse" },
  { name: "Any agent with web access", how: "Point it at the catalogue written for agents.", code: "https://chartreuse.dev/llms.txt" },
];
function Agents() {
  return (
    <section className="wrap hm-sec hm-agents sm-hide" aria-labelledby="hm-agents-h">
      <h2 className="sec" id="hm-agents-h">Use it from your agent</h2>
      <p className="hm-lede"><span className="sm-hide">Chartreuse is built for agents first. Your agent asks which chart fits the data, installs that chart's source and renders it, motion and sound included.</span><span className="sm-only">Your agent picks the chart, installs it and renders it.</span></p>
      <More label="Setup for each agent"><div className="hm-agent-grid">{AGENTS.map((a) => <div key={a.name} className="hm-agent-card"><b>{a.name}</b><p>{a.how}</p><div className="hm-code"><pre><code>{a.code}</code></pre><Copy text={a.code} event={["install.copied", { method: a.name, where: "agents" }]} /></div></div>)}</div>
        {/* phones keep one prelaunch note, the hero's */}
        {PRELAUNCH && <a className="hm-pre sm-hide" href={TODAY_INSTALL}>The plugin, MCP server and skill go live with the npm package at launch. Until then agents can read llms.txt and install from the registry →</a>}
        <AgentPrompt /></More>
      <p><a href="/docs/agents/">Agent docs →</a></p>
    </section>
  );
}
const WHY = [
  ["D3", "D3 gives you the parts, and you build every chart yourself. Chartreuse charts are D3 underneath, already designed, animated and voiced, and the source lands in your project."],
  ["ECharts, Recharts, Chart.js", "Those are packages you configure. Chartreuse copies each chart's code into your repo, so there's no chart package to pin, and every example comes with real public data and its source."],
  ["For agents", "Other libraries leave the choice of chart to the agent. Chartreuse tells it which chart fits the data and when not to use one (suggest_charts in the MCP server, \"use it when / avoid it when\" on every chart)."],
];
function WhyNot() {
  return (
    <section className="wrap hm-sec sm-hide" aria-labelledby="hm-why-h">
      <h2 className="sec" id="hm-why-h">Why not D3 or ECharts?</h2>
      <More label="Show the short answer"><dl className="hm-why-list">{WHY.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></More>
      <p><a href="/compare/">The full comparison →</a></p>
    </section>
  );
}
const FAQ = [
  ["Is it free?", "Yes. Every chart is open source under MIT: no paid tier and no account."],
  ["Which frameworks does it work with?", "Charts are plain TypeScript and D3 mounted into a DOM element, so they work in React, Vue, Svelte or a static page."],
  ["Will my page start making noise?", "No. Motion plays once when a chart scrolls into view, and sound stays off until the viewer turns it on."],
  ["Can I export a video or a GIF?", `Yes. Run npx chartreuse add <chart>, then npx chartreuse render <chart> --format gif (or mp4, png) on your machine${PRELAUNCH ? " once the package is on npm at launch" : ""}. The Studio gives you that command with your look, and a PNG downloads from any chart in the browser.`],
  ["Where does the example data come from?", "Real public sources such as Our World in Data, USGS and the World Bank. Each chart names its source and when it was fetched."],
  ["How does an agent use it?", "Through the MCP server (it suggests charts for your data and returns their code), the agent skill, the CLI, or llms.txt for agents that only read the web."],
];
function Faq() {
  return (
    <section className="wrap hm-sec sm-hide" aria-labelledby="hm-faq-h">
      <h2 className="sec" id="hm-faq-h">Questions</h2>
      <div className="hm-faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
    </section>
  );
}

// ---------------------------------------------------------------- the page
const FILM_CHARTS = [
  [0, "waffle", "Waffle"],
  [19.5, "stacked-100", "100% stacked bar"],
  [21 + 1 / 3, "waffle", "Waffle"],
  [26 + 2 / 3, "world-choropleth", "World map"],
  [34 + 2 / 3, "guess-reveal", "Guess, then reveal"],
  [42 + 2 / 3, "bubble-pit", "Bubble Pit"],
  [50 + 2 / 3, "glyph-creatures", "Glyph Creatures"],
  [62, "waffle", "Waffle"],
  [71 + 1 / 3, "glyph-creatures", "Glyph Creatures"],
] as const;

function VideoExplainers() {
  const player = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [, id, name] = FILM_CHARTS[chapter];
  const withSound = async () => {
    const video = player.current;
    if (!video) return;
    setFailed(false);
    video.muted = false;
    try {
      await video.play();
    } catch (error) {
      if (player.current === video && (error as Error).name !== "AbortError") setFailed(true);
    }
  };
  return <section className="wrap hm-sec hm-film" id="film" aria-labelledby="film-title">
    <div>
      <h2 className="sec" id="film-title">Turn a spreadsheet into an animated story</h2>
      <p className="hm-lede">Ask ChatGPT for a script. Paste your data into Studio, pick a chart and match the animation to your voiceover.</p>
      <p className="hm-lede">Run the command from Studio to export a free MP4 with sound or a looping GIF.</p>
      <div className="hm-hero-btns">
        <Link className="cr-chip hm-primary" to="/studio/waffle?tab=export&format=mp4" onClick={() => track("video.studio_opened", { format: "mp4" })}>Make an MP4</Link>
        <Link className="cr-chip" to="/studio/waffle?tab=export&format=gif" onClick={() => track("video.studio_opened", { format: "gif" })}>Make a GIF</Link>
      </div>
      <p className="hm-samples">Download the Waffle chart · <a href="/examples/waffle.mp4" download onClick={() => track("video.download_clicked", { format: "mp4" })}>MP4</a> · <a href="/examples/waffle.gif" download onClick={() => track("video.download_clicked", { format: "gif" })}>GIF</a></p>
    </div>
    <figure>
      <video ref={player} aria-label="Chartreuse Studio launch film"
        onTimeUpdate={e => {
          const at = e.currentTarget.currentTime;
          const next = FILM_CHARTS.reduce<number>((found, [start], index) => at >= start ? index : found, 0);
          if (chapter !== next) setChapter(next);
        }}
        onPlaying={e => { setFailed(false); setPlaying(!e.currentTarget.muted); }}
        onPause={() => setPlaying(false)}
        onVolumeChange={e => setPlaying(!e.currentTarget.paused && !e.currentTarget.muted)}
        controls playsInline preload="none" poster="/examples/studio.jpg"
        onPlay={() => track("video.played", { video: "studio" })} onEnded={() => track("video.completed", { video: "studio" })}>
        <source src="/examples/chartreuse-mobile.mp4" media="(max-width: 640px)" type="video/mp4" />
        <source src="/examples/chartreuse-studio.mp4" type="video/mp4" />
        <track kind="captions" src="/examples/studio.vtt" label="English" srcLang="en" />
      </video>
      <div className="hm-film-controls">
        <button type="button" className="cr-chip" onClick={() => playing ? player.current?.pause() : void withSound()}>
          {playing ? "Pause film" : "Play with sound"}
        </button>
        <Link className="cr-chip" to={`/charts/${id}`} onClick={() => track("video.chart_opened", { chart_id: id })}>Try {name} →</Link>
        <a href="/examples/chartreuse-audio.mp3">Audio only</a>
        <a href="/examples/chartreuse-sound.mov">QuickTime MOV</a>
      </div>
      {failed && <p role="alert">Playback failed. <a href="/examples/chartreuse-mobile.mp4">Open the mobile MP4</a>.</p>}
      <figcaption>Chartreuse Studio · 1 min 30 sec · AI voices by ElevenLabs. Skyline based on <a href="https://data.sfgov.org/d/ynuv-fyni">DataSF building footprints</a>. Electricity data from <a href="https://github.com/owid/energy-data">Our World in Data</a>.</figcaption>
    </figure>
  </section>;
}

function Showcase() {
  const [demo, select] = useState(DEMOS[0]);
  const [replay, restart] = useState(0);
  const [enabled, setEnabled] = useState(sound.on);
  const [muted, setLocalMute] = useState(() => isMuted(demo.id));
  useEffect(() => onSound(setEnabled) as unknown as () => void, []);
  useEffect(() => {
    setLocalMute(isMuted(demo.id));
    const stop = onMute((id, value) => { if (id === demo.id) setLocalMute(value); });
    return () => { stop(); };
  }, [demo.id]);
  const audible = enabled && !muted;
  const hear = () => {
    track("showcase.sound_changed", { chart_id: demo.id, enabled: !audible });
    if (audible) { setMuted(demo.id, true); return; }
    setMuted(demo.id, false);
    sound.on = true;
    restart(n => n + 1);
  };
  const prompt = `Install the Chartreuse ${demo.name} in this project with npx chartreuse add ${demo.id} --via home-agent. Read https://chartreuse.dev/charts/${demo.id} and use the chart's source and sample data to mount a working example with a sound toggle.${demo.id === "ranked-table" ? " Set meta.hints.view to leaderboard." : ""} Start the dev server and give me the URL.`;
  return <section className="hero wrap hm-sec hm-hero">
    <div className="hm-hero-text">
      <h1>Chart<span>reuse</span></h1>
      <p className="hm-tag">Charts that move. Data you can hear.</p>
      <div className="hm-hero-btns">
        <Link className="cr-chip hm-primary" onClick={() => track("showcase.data_started", { chart_id: demo.id })} to={`/studio/${demo.id}?tab=data`}>Try your data</Link>
        <Link className="cr-chip" to="/charts">Browse charts</Link>
        <Copy key={demo.id} text={prompt} label="Copy agent prompt" event={["agent_prompt.copied", { chart_id: demo.id, where: "hero" }]} />
      </div>
      <InstallTabs where="hero" id={demo.id} />
      <a className="hm-watch" href="#film">▶ Watch the Studio film · 1m 30s</a>
    </div>
    <div className="hm-hero-chart">
      <div className="hm-tabs" role="group" aria-label="Live examples">
        {DEMOS.map(m => <button type="button" key={m.id} className="cr-chip" aria-pressed={m.id === demo.id}
          onClick={() => { if (m.id !== demo.id) { select(m); track("showcase.selected", { chart_id: m.id }); } }}>{m.name}</button>)}
      </div>
      <div className="hm-demo-tools">
        <button type="button" className="cr-chip" aria-pressed={audible} onClick={hear}>{audible ? "♪ Mute this chart" : "♪ Hear this chart"}</button>
        <button type="button" className="cr-chip" onClick={() => { restart(n => n + 1); track("showcase.replayed", { chart_id: demo.id }); }}>↻ Replay</button>
      </div>
      <ChartFrame key={demo.id + replay} meta={demo} compact eager showcase autoplay={demo.id === "bar-race"} />
    </div>
  </section>;
}

export function Home() {
  const [params, setParams] = useSearchParams(); const [q, setQ] = useState(params.get("q") || "");
  const [ph, setPh] = useState(""); const input = useRef<HTMLInputElement>(null);
  // Phones: the hero mounts only the selected chart. The example grids and the how-to,
  // agents, Why-not and FAQ sections stay in the page for crawlers but are hidden (sm-hide: display none, so not focusable),
  // and on phones they mount no charts; Docs, Quickstart, MCP and Skill sit in the Menu.
  const narrow = useNarrow();
  const found = useMemo(() => forgivingSearch(q, CHARTS, 4), [q]), hits = found.hits;
  // four to try: different kinds of data each time
  const featured = useMemo(() => { const pick = FEATURED.map((id) => CHARTS.find((m) => m.id === id)).filter(Boolean) as typeof CHARTS; const seen = new Set(pick.map((m) => m.family));
    const more = [...CHARTS].sort(() => Math.random() - .5).filter((m) => m.id !== "bar-race" && !m.id.startsWith("run-") && !seen.has(m.family) && seen.add(m.family)).slice(0, 4 - pick.length); return [...pick, ...more]; }, []);
  useEffect(() => { const t = setTimeout(() => setParams(q ? { q } : {}, { replace: true }), 300); return () => clearTimeout(t); }, [q]);
  useEffect(() => trackSearch(q, hits), [q]); // search.performed once typing pauses
  // typewriter placeholder, cycling the examples
  useEffect(() => { let i = 0, j = 0, dir = 1, t: number; const step = () => { const s = TYPED[i]; j += dir; setPh(s.slice(0, j));
      if (j === s.length) { dir = -1; t = window.setTimeout(step, 1600); return; } if (j === 0) { dir = 1; i = (i + 1) % TYPED.length; } t = window.setTimeout(step, dir > 0 ? 55 : 22); };
    if (narrow || matchMedia("(prefers-reduced-motion: reduce)").matches) return; t = window.setTimeout(step, 600); return () => clearTimeout(t); }, [narrow]);
    const toSearch = () => { document.getElementById("hm-find-h")?.scrollIntoView({ behavior: "smooth" }); setTimeout(() => input.current?.focus({ preventScroll: true }), 400); };
  return (
    <main className="hm">
      <Bubbles pulse={hits.length + q.length} />
      <Showcase />
      <section className="wrap hm-sec hm-find" aria-labelledby="hm-find-h">
        <h2 className="sec" id="hm-find-h">{CHART_COUNT} open-source charts</h2>
        <p className="hm-lede">Describe your data to find a chart, or let your AI agent pick one for you.</p>
        <Link className="cr-chip" to="/charts?mobile=1" onClick={() => track("home.mobile_charts_opened")}>Browse {PHONE_COUNT} charts for phones →</Link>
        <div className="search" style={{ "--cw": q ? (found.guessed ? "closest ideas" : `${hits.length} ideas`).length : 0 } as React.CSSProperties}>
          <svg className="glass" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); }} placeholder={ph || "Describe your data"} aria-label="Describe what you want to show, or the data you have" />
          {q && <span className="count">{found.guessed ? "closest ideas" : `${hits.length} ideas`}</span>}
        </div>
        <div className="examples">{EXAMPLES.map((e) => <button key={e} type="button" className="cr-chip" aria-pressed={q === e} onClick={() => { setQ(q === e ? "" : e); input.current?.focus(); }}>{e}</button>)}</div>
        {q && (hits.length ? <>{found.guessed && <p className="hm-guess">No exact match for “{q}”, so here are the closest charts. Try words like “over time”, “share of a total” or “by country”.</p>}<div className="results hm-grid" key={hits.map((h) => h.meta.id).join()}>{hits.map((h, i) => (
            <div key={h.meta.id} style={{ animationDelay: `${i * 60}ms` }}><span className="hm-why" title={h.why || undefined}>{h.why || "\u00a0"}</span>{narrow ? <Link to={`/charts/${h.meta.id}`}>{h.meta.name} →</Link> : <ChartFrame meta={h.meta} compact />}</div>))}</div></>
          : <p style={{ textAlign: "center", color: "var(--muted)", padding: "24px 0 48px" }}>Nothing yet for that. Try "over time", "share of a total", "a map", or <Link to="/charts">browse all {CHART_COUNT}</Link>.</p>)}
        <Link className="cr-chip" to="/charts">Browse all {CHART_COUNT} charts →</Link>
      </section>
      <VideoExplainers />
      <DataToday />
      <section className="wrap hm-sec hm-try sm-hide">
        <div className="hm-row-h"><h2 className="sec">A few to try</h2><Link to="/charts">See all {CHART_COUNT} →</Link></div>
        <div className="results hm-grid">{featured.map((m, i) => <div key={m.id} style={{ animationDelay: `${i * 60}ms` }}>{narrow ? <Link to={`/charts/${m.id}`}>{m.name}</Link> : <ChartFrame meta={m} compact />}</div>)}</div>
      </section>
      <Agents />
      <HowTo onTry={toSearch} />
      <WhyNot />
      <Faq />
    </main>
  );
}
