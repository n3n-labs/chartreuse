import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CHARTS } from "../lib/registry";
import { forgivingSearch } from "../lib/forgive";
import { sound } from "../lib/sound";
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
const HERO = CHARTS.find((m) => m.id === "bar-race")!; // the moving chart beside the hero line
const ROUND = `${Math.floor(CHARTS.length / 100) * 100}+`; // "200+"

// ---------------------------------------------------------------- the bubbles
// Ink bubbles that roam the whole window, bounce off its edges and off each other with a springy squash and stretch, shy away
// a little from the cursor and jump when you type or scroll. Click one and it boings away; click empty paper and it blows new ones. Once in a
// while one bubble wears a faint glint ring: only that one can be popped (with a sound): it slows to a stop under the cursor so you can click it. Then it's a while before another turns up.
type B = { x: number; y: number; vx: number; vy: number; r: number; c: number; sq: number; sv: number; ax: number; s: number; sgv: number; dead: number; rare?: boolean; hover?: number };
type Drop = { x: number; y: number; vx: number; vy: number; r: number; c: number; life: number };
const INTERACTIVE = "a, button, input, select, textarea, label, summary, details, .cr-card, .cr-frame, .cr-viz, .hm-how, .hm-today, pre, code, .cr-top, footer";

function Bubbles({ pulse }: { pulse: number }) {
  const ref = useRef<HTMLCanvasElement>(null), top = useRef<HTMLCanvasElement>(null); const kick = useRef(0);
  useEffect(() => { kick.current = 1; }, [pulse]);
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext("2d")!, cf = top.current!, gf = cf.getContext("2d")!; let raf = 0, W = 0, H = 0, last = performance.now(), lastY = scrollY;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const make = (x: number, y: number, r = 5 + Math.random() * 16, burst = 0): B => { const a = Math.random() * 6.28, sp = 40 + Math.random() * 70 + burst;
      return { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r, c: Math.floor(Math.random() * 6), sq: 0, sv: 0, ax: 0, s: reduced ? 1 : 0, sgv: 0, dead: 0 }; };
    // performance (Neha, 11 Dec: the hero bar race stuttered): the back canvas draws at 1x (soft blobs at 62% opacity look
    // the same) and the rare bubble's canvas is a small square moved with a transform, not a second full-screen layer
    const FS = 96, df = Math.min(2, devicePixelRatio || 1);
    const size = () => { W = innerWidth; H = innerHeight; cv.width = W; cv.height = H; g.setTransform(1, 0, 0, 1, 0, 0);
      cf.width = cf.height = FS * df; cf.style.width = cf.style.height = `${FS}px`; gf.setTransform(df, 0, 0, df, 0, 0); };
    size();
    const n = Math.round(Math.min(34, Math.max(14, (W * H) / 42000)));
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
    const onMove = (e: PointerEvent) => { mouse.x = e.clientX; mouse.y = e.clientY;
      const over = bs.some((b) => b.rare && !b.dead && Math.hypot(b.x - mouse.x, b.y - mouse.y) < b.r + 22);
      document.body.style.cursor = over ? "pointer" : ""; };
    const onLeave = () => { mouse.x = mouse.y = -1e4; };
    let swallow = false; const onClick = (e: MouseEvent) => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } };
    const onDown = (e: PointerEvent) => { const x = e.clientX, y = e.clientY;
      // the rare one floats above the page, so a click on it pops it wherever it is (and the click stops there)
      const rareHit = bs.find((b) => b.rare && !b.dead && Math.hypot(b.x - x, b.y - y) < b.r + 22);
      if (rareHit) { e.preventDefault(); e.stopPropagation(); swallow = true; setTimeout(() => { swallow = false; }, 600); pop(rareHit); return; }
      if ((e.target as Element).closest?.(INTERACTIVE)) return;
      const hit = bs.find((b) => !b.dead && Math.hypot(b.x - x, b.y - y) < b.r + 8);
      // any other bubble you click just boings away; empty paper blows a few new ones
      if (hit) { const dx = hit.x - x || 0.1, dy = hit.y - y || -1, d = Math.hypot(dx, dy); hit.vx += (dx / d) * 260; hit.vy += (dy / d) * 260; squash(hit, dx / d, dy / d, 220); sound.tick(); return; }
      if (bs.length < 60) { for (let k = 0; k < 3; k++) bs.push(make(x, y, 5 + Math.random() * 10, 120)); sound.tick(); } };
    const onScroll = () => { const dy = Math.max(-60, Math.min(60, scrollY - lastY)); lastY = scrollY; for (const b of bs) { b.vy -= dy * 1.2; b.vx += (Math.random() - .5) * Math.abs(dy) * 1.2; } };
    addEventListener("resize", size); addEventListener("pointermove", onMove, { passive: true }); document.addEventListener("pointerleave", onLeave);
    addEventListener("pointerdown", onDown, true); addEventListener("click", onClick, true); addEventListener("scroll", onScroll, { passive: true });
    const MAX = 420;
    const step = (dt: number) => {
      const k = kick.current; kick.current *= 0.9;
      if (!bs.some((b) => b.rare && !b.dead) && performance.now() > nextRare) { const pool = bs.filter((b) => !b.dead && b.r > 10); const b = pool[Math.floor(Math.random() * pool.length)]; if (b) { b.rare = true; b.sv += 0.6; } }
      for (const b of bs) { if (b.dead) continue;
        { const dx = b.x - mouse.x, dy = b.y - mouse.y, dist = Math.hypot(dx, dy);
          if (b.rare) {
            // the rare one waits for you: near the cursor it slows almost to a stop and wobbles, so it can be clicked
            if (dist < b.r + 60) { const keep = Math.pow(0.02, dt); b.vx *= keep; b.vy *= keep; b.hover = 1; if (Math.random() < dt * 3) b.sv += 0.08; } else b.hover = 0;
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
    let shown = false;
    const draw = () => { g.clearRect(0, 0, W, H); let rare = false;
      for (const b of bs) { if (b.dead) continue; const r = b.r * Math.max(0, b.s); const g = b.rare ? gf : g0;
        if (b.rare) { rare = true; gf.clearRect(0, 0, FS, FS); cf.style.transform = `translate(${(b.x - FS / 2).toFixed(1)}px, ${(b.y - FS / 2).toFixed(1)}px)`; }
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
    const loop = (t: number) => { const dt = Math.min(0.033, (t - last) / 1000); last = t; step(dt); draw(); raf = requestAnimationFrame(loop); };
    if (reduced) draw(); else raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); mo.disconnect(); document.body.style.cursor = ""; removeEventListener("resize", size); removeEventListener("pointermove", onMove); document.removeEventListener("pointerleave", onLeave); removeEventListener("pointerdown", onDown, true); removeEventListener("click", onClick, true); removeEventListener("scroll", onScroll); };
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
        <p>Every day this page fetches fresh public data, works out what shape it has, and picks the chart that fits it best.</p>
      </div>
      {t ? <div className="hm-today-grid">
        <ChartFrame meta={t.meta} data={t.data} eager />
        <ol className="hm-pipe" aria-label="How today's chart was picked">
          <li><span className="hm-live" data-live={t.live}>{t.live ? `Today · ${t.date}` : "Saved copy"}</span></li>
          <li><b>Fetched</b><span>{t.meta.source.publisher}{t.rows ? `, ${t.rows} ${t.rows === 1 ? "row" : "rows"}` : ""}</span></li>
          <li><b>Saw its shape</b><span>{t.why.split(":")[0]}</span></li>
          <li><b>Picked</b><span>{t.meta.name}</span></li>
          {t.note && <li className="hm-pipe-note">{t.note}</li>}
          <li><Link className="cr-chip" to={`/charts/${t.meta.id}`}>About the {t.meta.name.toLowerCase()} →</Link></li>
          <li><span>Use it</span><Install id={t.meta.id} /></li>
        </ol>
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
function InstallTabs({ where }: { where: string }) {
  const [tab, setTab] = useState(SETUPS[0].id); const s = SETUPS.find((x) => x.id === tab)!;
  return (<div className="hm-install">
    <div className="hm-tabs" role="tablist" aria-label="Install">{SETUPS.map((x) => <button key={x.id} type="button" role="tab" aria-selected={x.id === tab} className="cr-chip" aria-pressed={x.id === tab} onClick={() => setTab(x.id)}>{x.label}</button>)}</div>
    <div className="hm-code" role="tabpanel"><pre><code>{s.code}</code></pre><Copy text={s.code} event={["install.copied", { method: s.id, where }]} /></div>
    {PRELAUNCH && !s.today && <a className="hm-pre" href={TODAY_INSTALL}>Available on npm at launch. Install it today from the registry, or use the shadcn tab →</a>}
  </div>);
}
function Copy({ text, label = "Copy", event }: { text: string; label?: string; event?: [string, Record<string, unknown>] }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="cr-chip hm-copy" onClick={() => { if (event) track(...event); navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1400); }, () => {}); }}>{done ? "Copied" : label}</button>;
}
// The install command with a copy button; before launch it also points to the way that works today.
// The agent prompt: the pill opens it, and "Copy prompt" sits beside it at the top, so it can be copied without opening it.
export function AgentPrompt() {
  const [open, setOpen] = useState(false);
  return (<div className="hm-agent">
    <div className="hm-agent-row"><button type="button" className="hm-agent-pill" aria-expanded={open} onClick={() => { setOpen(!open); }}><span aria-hidden="true">✦</span>Else, pass this to your agent, and it will do the job.</button>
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
    <section className="wrap hm-how hm-sec" aria-labelledby="hm-how-h">
      <h2 className="sec" id="hm-how-h">How to use</h2>
      <p className="hm-lede">From install to a GIF in four steps.</p>
      <ol className="hm-steps">
        <li><b>Install</b><p>Add a chart to your project as source you own, or give your AI agent the MCP server or the skill so it picks and installs charts itself.</p>
          <InstallTabs where="how-to" /></li>
        <li><b>Describe your data</b><p>Say what you have in your own words, or tap an example. You get the charts that fit it, each drawn with real public data.</p><button type="button" className="cr-chip" onClick={onTry}>Try the search ↑</button></li>
        <li><b>Make it yours</b><p>Open the chart in the Studio: paste your rows, then change the look, the type, the speed and the sound.</p><Link className="cr-chip" to="/studio">Open the Studio</Link></li>
        <li><b>Render the GIF</b><p>Render a GIF, MP4 or PNG on your machine with one command{PRELAUNCH ? " (on npm at launch)" : ""}. The Studio gives you the command and your look. A PNG downloads from any chart.</p><div className="hm-code"><pre><code>npx chartreuse render bar-race --format gif</code></pre><Copy text="npx chartreuse render bar-race --format gif" /></div><Link className="cr-chip" to="/studio/bar-race?format=gif">Get the command</Link></li>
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
    <section className="wrap hm-sec hm-agents" aria-labelledby="hm-agents-h">
      <h2 className="sec" id="hm-agents-h">Use it from your agent</h2>
      <p className="hm-lede">Chartreuse is built for agents first. Your agent asks which chart fits the data, installs that chart's source and renders it, motion and sound included.</p>
      <div className="hm-agent-grid">{AGENTS.map((a) => <div key={a.name} className="hm-agent-card"><b>{a.name}</b><p>{a.how}</p><div className="hm-code"><pre><code>{a.code}</code></pre><Copy text={a.code} event={["install.copied", { method: a.name, where: "agents" }]} /></div></div>)}</div>
      {PRELAUNCH && <a className="hm-pre" href={TODAY_INSTALL}>The plugin, MCP server and skill go live with the npm package at launch. Until then agents can read llms.txt and install from the registry →</a>}
      <AgentPrompt />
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
    <section className="wrap hm-sec" aria-labelledby="hm-why-h">
      <h2 className="sec" id="hm-why-h">Why not D3 or ECharts?</h2>
      <dl className="hm-why-list">{WHY.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p><a href="/compare/">The full comparison →</a></p>
    </section>
  );
}
const FAQ = [
  ["Is it free?", "Yes. Every chart is open source under MIT: no paid tier and no account."],
  ["Which frameworks does it work with?", "Charts are plain TypeScript and D3 mounted into a DOM element, so they work in React, Vue, Svelte or a static page."],
  ["Will my page start making noise?", "No. Motion plays once when a chart scrolls into view, and sound stays off until the viewer turns it on."],
  ["Can I export a video or a GIF?", `Yes. Run npx chartreuse render <chart> --format gif (or mp4, png) on your machine${PRELAUNCH ? " once the package is on npm at launch" : ""}. The Studio gives you that command with your look, and a PNG downloads from any chart in the browser.`],
  ["Where does the example data come from?", "Real public sources such as Our World in Data, USGS and the World Bank. Each chart names its source and when it was fetched."],
  ["How does an agent use it?", "Through the MCP server (it suggests charts for your data and returns their code), the agent skill, the CLI, or llms.txt for agents that only read the web."],
];
function Faq() {
  return (
    <section className="wrap hm-sec" aria-labelledby="hm-faq-h">
      <h2 className="sec" id="hm-faq-h">Questions</h2>
      <div className="hm-faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
    </section>
  );
}

// ---------------------------------------------------------------- the page
export function Home() {
  const [params, setParams] = useSearchParams(); const [q, setQ] = useState(params.get("q") || "");
  const [ph, setPh] = useState(""); const input = useRef<HTMLInputElement>(null);
  const found = useMemo(() => forgivingSearch(q, CHARTS, 4), [q]), hits = found.hits;
  // four to try: different kinds of data each time
  const featured = useMemo(() => { const pick = FEATURED.map((id) => CHARTS.find((m) => m.id === id)).filter(Boolean) as typeof CHARTS; const seen = new Set(pick.map((m) => m.family));
    const more = [...CHARTS].sort(() => Math.random() - .5).filter((m) => m.id !== "bar-race" && !m.id.startsWith("run-") && !seen.has(m.family) && seen.add(m.family)).slice(0, 4 - pick.length); return [...pick, ...more]; }, []);
  useEffect(() => { const t = setTimeout(() => setParams(q ? { q } : {}, { replace: true }), 300); return () => clearTimeout(t); }, [q]);
  useEffect(() => trackSearch(q, hits), [q]); // search.performed once typing pauses
  // typewriter placeholder, cycling the examples
  useEffect(() => { let i = 0, j = 0, dir = 1, t: number; const step = () => { const s = TYPED[i]; j += dir; setPh(s.slice(0, j));
      if (j === s.length) { dir = -1; t = window.setTimeout(step, 1600); return; } if (j === 0) { dir = 1; i = (i + 1) % TYPED.length; } t = window.setTimeout(step, dir > 0 ? 55 : 22); };
    t = window.setTimeout(step, 600); return () => clearTimeout(t); }, []);
    const toSearch = () => { document.getElementById("hm-find-h")?.scrollIntoView({ behavior: "smooth" }); setTimeout(() => input.current?.focus({ preventScroll: true }), 400); };
  return (
    <main className="hm">
      <Bubbles pulse={hits.length + q.length} />
      <section className="hero wrap hm-sec hm-hero">
        <div className="hm-hero-text">
          <h1>Chart<span>reuse</span></h1>
          <p className="hm-tag">The agents-first chart library.</p>
          <p className="hm-sub">Your AI agent picks the right chart for your data, installs its source and renders it with motion and sound. People get the same <b className="hm-count">{ROUND} charts</b>. Open source, MIT.</p>
          <InstallTabs where="hero" />
          <AgentPrompt />
          <div className="hm-hero-btns"><Link className="cr-chip hm-primary" to="/charts">Browse all {CHARTS.length} charts</Link><a className="cr-chip" href="/docs/start/quickstart/">Quickstart</a></div>
        </div>
        <div className="hm-hero-chart"><ChartFrame meta={HERO} compact eager autoplay /></div>
      </section>
      <section className="wrap hm-sec hm-find" aria-labelledby="hm-find-h">
        <h2 className="sec" id="hm-find-h">What data do you have?</h2>
        <div className="search">
          <svg className="glass" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); }} placeholder={ph || "Describe your data"} aria-label="Describe what you want to show, or the data you have" />
          {q && <span className="count">{found.guessed ? "closest ideas" : `${hits.length} ideas`}</span>}
        </div>
        <div className="examples">{EXAMPLES.map((e) => <button key={e} type="button" className="cr-chip" aria-pressed={q === e} onClick={() => { setQ(q === e ? "" : e); input.current?.focus(); }}>{e}</button>)}</div>
        {q && (hits.length ? <>{found.guessed && <p className="hm-guess">No exact match for “{q}”, so here are the closest charts. Try words like “over time”, “share of a total” or “by country”.</p>}<div className="results hm-grid" key={hits.map((h) => h.meta.id).join()}>{hits.map((h, i) => (
            <div key={h.meta.id} style={{ animationDelay: `${i * 60}ms` }}><span className="hm-why" title={h.why || undefined}>{h.why || "\u00a0"}</span><ChartFrame meta={h.meta} compact /></div>))}</div></>
          : <p style={{ textAlign: "center", color: "var(--muted)", padding: "24px 0 48px" }}>Nothing yet for that. Try "over time", "share of a total", "a map", or <Link to="/charts">browse all {CHARTS.length}</Link>.</p>)}
      </section>
      <DataToday />
      <section className="wrap hm-sec hm-try">
        <div className="hm-row-h"><h2 className="sec">A few to try</h2><Link to="/charts">See all {CHARTS.length} →</Link></div>
        <div className="results hm-grid">{featured.map((m, i) => <div key={m.id} style={{ animationDelay: `${i * 60}ms` }}><ChartFrame meta={m} compact /></div>)}</div>
      </section>
      <Agents />
      <HowTo onTry={toSearch} />
      <WhyNot />
      <Faq />
    </main>
  );
}
