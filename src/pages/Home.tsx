import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CHARTS } from "../lib/registry";
import { search } from "../lib/search";
import { sound } from "../lib/sound";
import { FAMILIES } from "../lib/types";
import { ChartFrame } from "../components/ChartFrame";
import { trackSearch } from "../lib/track";

const EXAMPLES = ["I have weekly counts for a year", "show before and after for each country", "what share each group makes up", "something playful with physics", "a fantasy map of my data", "how big is a trillion", "the odds of success", "how people flow through a funnel", "words people use most"];

// A field of ink dots that drifts, and jumps when results change: the page's one playful moment.
function Inkfield({ pulse }: { pulse: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const kick = useRef(0);
  useEffect(() => { kick.current = 1; }, [pulse]);
  useEffect(() => {
    const cv = ref.current!; const g = cv.getContext("2d")!; let raf = 0; const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dots = Array.from({ length: 46 }, (_, i) => ({ x: Math.random(), y: Math.random(), r: 3 + Math.random() * 9, c: i % 6, vx: (Math.random() - .5) * .0006, vy: (Math.random() - .5) * .0006, p: Math.random() * 6.28 }));
    const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d; g.setTransform(d, 0, 0, d, 0, 0); };
    size(); addEventListener("resize", size);
    const draw = (t: number) => { const r = cv.getBoundingClientRect(), cs = getComputedStyle(document.documentElement), ink = [1, 2, 3, 4, 5, 6].map((i) => cs.getPropertyValue(`--c${i}`).trim());
      g.clearRect(0, 0, r.width, r.height); const k = kick.current; kick.current *= 0.94;
      for (const d of dots) { if (!reduced) { d.x += d.vx + Math.sin(t / 1800 + d.p) * .0002; d.y += d.vy + Math.cos(t / 2100 + d.p) * .0002; if (d.x < 0 || d.x > 1) d.vx *= -1; if (d.y < 0 || d.y > 1) d.vy *= -1; }
        g.globalAlpha = .55; g.fillStyle = ink[d.c]; g.beginPath(); g.arc(d.x * r.width, d.y * r.height - k * 14 * Math.sin(d.p + t / 90), d.r * (1 + k * .6), 0, 7); g.fill(); }
      if (!reduced) raf = requestAnimationFrame(draw); };
    raf = requestAnimationFrame(draw); return () => { cancelAnimationFrame(raf); removeEventListener("resize", size); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: -1, opacity: .5 }} />;
}

export function Home() {
  const [params, setParams] = useSearchParams(); const [q, setQ] = useState(params.get("q") || "");
  const [ph, setPh] = useState(""); const input = useRef<HTMLInputElement>(null);
  const hits = useMemo(() => search(q, CHARTS).slice(0, 9), [q]);
  const counts = useMemo(() => Object.fromEntries(FAMILIES.map((f) => [f.id, CHARTS.filter((c) => c.family === f.id).length])), []);
  const featured = useMemo(() => [...CHARTS].sort(() => Math.random() - .5).slice(0, 6), []);
  useEffect(() => { const t = setTimeout(() => setParams(q ? { q } : {}, { replace: true }), 300); return () => clearTimeout(t); }, [q]);
  useEffect(() => { if (hits.length) sound.pop(hits.length); }, [hits.map((h) => h.meta.id).join()]);
  useEffect(() => trackSearch(q, hits), [q]); // search.performed once typing pauses
  // typewriter placeholder, cycling the examples
  useEffect(() => { let i = 0, j = 0, dir = 1, t: number; const step = () => { const s = EXAMPLES[i]; j += dir; setPh(s.slice(0, j));
      if (j === s.length) { dir = -1; t = window.setTimeout(step, 1600); return; } if (j === 0) { dir = 1; i = (i + 1) % EXAMPLES.length; } t = window.setTimeout(step, dir > 0 ? 55 : 22); };
    t = window.setTimeout(step, 600); return () => clearTimeout(t); }, []);
  return (
    <main>
      <section className="hero wrap" style={{ position: "relative" }}>
        <Inkfield pulse={hits.length + q.length} />
        <h1>Chart<span>reuse</span></h1>
        <p>{CHARTS.length} chart types with motion and sound, from bar charts to fantasy maps. Say what you want to show, or what data you have.</p>
        <div className="search">
          <svg className="glass" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref={input} autoFocus value={q} onChange={(e) => { setQ(e.target.value); sound.tick(); }} placeholder={ph || "Describe your data"} aria-label="Describe what you want to show, or the data you have" />
          {q && <span className="count">{hits.length ? `${hits.length} ideas` : "no match yet"}</span>}
        </div>
        <div className="examples">{EXAMPLES.slice(0, 6).map((e) => <button key={e} type="button" className="cr-chip" onClick={() => { setQ(e); sound.chime(); input.current?.focus(); }}>{e}</button>)}</div>
      </section>
      <section className="wrap">
        {q ? (hits.length ? <div className="results" key={hits.map((h) => h.meta.id).join()}>{hits.map((h, i) => (
            <div key={h.meta.id} style={{ animationDelay: `${i * 60}ms`, display: "grid", gap: 6 }}>{h.why && <span style={{ font: "500 12px var(--ui-mono)", color: "var(--brand)" }}>{h.why}</span>}<ChartFrame meta={h.meta} compact /></div>))}</div>
          : <p style={{ textAlign: "center", color: "var(--muted)", padding: "24px 0 48px" }}>Nothing yet for that. Try "over time", "share of a total", "a map", or <Link to="/charts">browse all {CHARTS.length}</Link>.</p>)
        : <>
            <h2 className="sec">What data do you have?</h2>
            <div className="families">{FAMILIES.map((f) => <Link key={f.id} to={`/charts?family=${f.id}`} className="fam" onMouseEnter={() => sound.pop(f.id.length)}><b>{f.name}</b><span>{f.blurb}</span><em>{counts[f.id] || 0} charts</em></Link>)}</div>
            <h2 className="sec">A few to try</h2>
            <div className="results">{featured.map((m, i) => <div key={m.id} style={{ animationDelay: `${i * 60}ms` }}><ChartFrame meta={m} compact /></div>)}</div>
          </>}
      </section>
    </main>
  );
}
