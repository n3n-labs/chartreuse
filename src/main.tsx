import { StrictMode, Suspense, lazy, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { REPO, starUrl, ISSUE_BUG, ISSUE_CHART, GH_LIVE } from "./lib/launch";
import { GitHubButtons } from "./components/GitHub";
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import "./theme.css";
import { Home } from "./pages/Home";
import { Browse } from "./pages/Browse";
import { ChartPage } from "./pages/ChartPage";
import { Static } from "./pages/Static";
import { Privacy, Watermark } from "./pages/Privacy";
import { useTrackChange, track } from "./lib/track"; // analytics: no-op without VITE_POSTHOG_KEY (docs/metrics.md)
import { useLook } from "./lib/themeswitch";
// rarely-first pages load on demand, so the home and chart pages download less (Core Web Vitals)
const QA = lazy(() => import("./pages/QA").then((m) => ({ default: m.QA })));
const Sounds = lazy(() => import("./pages/Sounds").then((m) => ({ default: m.Sounds })));
const QAChart = lazy(() => import("./pages/QAChart").then((m) => ({ default: m.QAChart })));
const Design = lazy(() => import("./pages/Design").then((m) => ({ default: m.Design })));
const Studio = lazy(() => import("./pages/Studio").then((m) => ({ default: m.Studio })));
import { Embed } from "./pages/Embed";
import "./lib/themeswitch"; // applies the remembered theme, tone, paper and pattern
import { sound, onSound, onUnlock, soundLocked, soundStuck, wakeSound } from "./lib/sound";
import { CHART_COUNT } from "./lib/count";
import { useScrollKeeper } from "./lib/scroll";
import { NoIndex } from "./lib/seo"; // scroll position on route changes, Back/Forward and reload

// /themes moved into the Studio (Style › Theme): old links land there
// How to say it, like Wikipedia's listen icon (Neha, 11 Dec): only on a click, in the browser's own voice, spelled the way
// it sounds (shar-TROOZ, /ʃɑːrˈtruːz/) so every voice gets it right
function Say() {
  const say = () => { const s = typeof speechSynthesis !== "undefined" ? speechSynthesis : null; if (!s) return; s.cancel();
    const u = new SpeechSynthesisUtterance("shar-trooz"); u.lang = "en-US"; u.rate = 0.85; const v = s.getVoices().find((x) => /^en(-|_)(US|GB)/i.test(x.lang)); if (v) u.voice = v; s.speak(u); };
  return <button type="button" className="cr-say" onClick={say} title="How to say it: shar-TROOZ (/ʃɑːrˈtruːz/)" aria-label="Hear how to say Chartreuse: shar-TROOZ">
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 6h3l4-3v10l-4-3H2z" fill="currentColor" /><path d="M11 5.5a3.5 3.5 0 0 1 0 5M12.8 3.5a6 6 0 0 1 0 9" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg></button>;
}
// Sound is on and a tap already tried to start it, but the phone still keeps the page silent: one small button says so
function SoundNudge() {
  const [, setTick] = useState(0); useEffect(() => { const re = () => setTick((n) => n + 1); const b = onSound(re); return () => { b(); }; }, []);
  if (!soundStuck()) return null;
  return <button type="button" className="cr-chip cr-sound-nudge" onClick={() => wakeSound()}>♪ Tap to turn sound on</button>;
}
function ThemesMoved() { try { localStorage.setItem("cr.studio.tab", "theme"); } catch {} return <Navigate to="/studio" replace />; }

function Top() {
  useScrollKeeper();
  const path = useLocation().pathname, home = path === "/" || path === "/charts"; // Home covers the search and the full list of charts
  const studio = path === "/studio" || path.startsWith("/studio/"); // the Studio sets dark or light in its own Look, so the site switch is hidden there
  const [on, setOn] = useState(sound.on), [menu, setMenu] = useState(false); // menu: the nav on phones
  useEffect(() => onSound(setOn) as unknown as () => void, []);
  const [, setTick] = useState(0); useEffect(() => { const re = () => setTick((n) => n + 1); const a = onUnlock(re), b = onSound(re); return () => { a(); b(); }; }, []); // "Click to hear" until the audio runs
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem("cr.theme") || ""; } catch { return ""; } });
  useEffect(() => { if (theme) document.documentElement.dataset.theme = theme; else delete document.documentElement.dataset.theme; try { localStorage.setItem("cr.theme", theme); } catch {} }, [theme]);
  const dark = theme ? theme === "dark" : !matchMedia("(prefers-color-scheme: light)").matches;
  const [look] = useLook(); useTrackChange("theme.changed", { theme: look.preset, tone: look.tone, paper: look.paper || "own", pattern: look.pattern, mode: theme || "system" });
  useTrackChange("sound.toggled", { on });
  return (
    <div className={`cr-top${menu ? " open" : ""}`}><div className="wrap">
      <Link to="/" className="cr-logo"><i aria-hidden="true" />Chartreuse</Link><Say />
      <nav className="cr-nav cr-fold-nav" id="cr-nav" onClick={(e) => { if ((e.target as Element).closest("a")) setMenu(false); }}><NavLink to="/" end className={() => (home ? "active" : "")} aria-current={home ? "page" : undefined}>Home</NavLink><NavLink to="/studio">Studio</NavLink><a href="/docs/agents/">For agents</a><a className="cr-sm-docs" href="/docs/">Docs</a><a className="cr-sm-docs" href="/docs/start/quickstart/">Quickstart</a><a className="cr-sm-docs" href="/docs/agents/mcp/">MCP server</a><a className="cr-sm-docs" href="/docs/agents/skill/">Agent skill</a>{GH_LIVE && <a className="cr-sm-docs" href={REPO} rel="noopener">GitHub</a>}</nav>
      <span className="cr-spacer" />
      <a className="cr-chip cr-docs-btn" href="/docs/">Docs</a><GitHubButtons />
      <button type="button" className="cr-chip cr-sound" aria-pressed={on} data-locked={on && soundLocked() ? "" : undefined} onClick={() => { sound.on = !on; }} aria-label={on ? (soundLocked() ? "Sound on, tap to hear" : "Sound on") : "Sound off"}>♪<span className="cr-long">{on ? (soundLocked() ? " Click to hear" : " Sound on") : " Sound off"}</span></button>
      {!studio && <button type="button" className="cr-chip" onClick={() => { setTheme(dark ? "light" : "dark"); }} aria-label={dark ? "Switch to light" : "Switch to dark"}>{dark ? "☀" : "☾"}<span className="cr-long">{dark ? " Light" : " Dark"}</span></button>}
      <button type="button" className="cr-chip cr-menu" aria-expanded={menu} aria-controls="cr-nav" onClick={() => setMenu(!menu)}>{menu ? "Close" : "Menu"}</button>
    </div></div>
  );
}

// The site footer: what it is, then the usual links (product, learn, for agents, project), then the small print.
function Foot() {
  return (
    <footer className="cr-foot"><div className="wrap cr-foot-in">
      <div className="cr-foot-brand"><Link to="/" className="cr-logo"><i aria-hidden="true" />Chartreuse</Link><p>{CHART_COUNT} chart types with motion and sound, for people and AI agents. Every example uses real public data with its source.</p><div className="cr-foot-cta"><code>npx chartreuse@0.1.6 add bar-race</code>{GH_LIVE && <a className="cr-chip" href={starUrl("footer")} rel="noopener" onClick={() => track("github.star_clicked", { where: "footer", placement: "footer" })}>★ Star on GitHub</a>}</div></div>
      <nav aria-label="Product"><h3>Product</h3><ul><li><Link to="/">Home</Link></li><li><Link to="/charts">All {CHART_COUNT} charts</Link></li><li><Link to="/studio">Studio</Link></li><li><a href="/compare/">Compare</a></li></ul></nav>
      <nav aria-label="Learn"><h3>Learn</h3><ul><li><a href="/docs/">Docs</a></li><li><a href="/docs/start/quickstart/">Quickstart</a></li><li><a href="/guides/animated-charts-for-video/">Animated charts for video</a></li><li><a href="/guides/d3-alternative/">D3 alternative</a></li><li><a href="/guides/beautiful-charts/">Beautiful charts</a></li><li><a href="/guides/economist-style-charts/">Economist-style charts</a></li></ul></nav>
      <nav aria-label="For agents"><h3>For agents</h3><ul><li><a href="/llms.txt">llms.txt</a></li><li><a href="/catalog.json">catalog.json</a></li><li><a href="/docs/agents/">MCP and skill</a></li></ul></nav>
      <nav aria-label="Project"><h3>Project</h3><ul><li><a href="/log/">Blog</a></li>{GH_LIVE && <><li><a href={REPO} rel="noopener">GitHub</a></li><li><a href={ISSUE_CHART} rel="noopener">Request a chart</a></li><li><a href={ISSUE_BUG} rel="noopener">Report an issue</a></li><li><a href={`${REPO}/blob/main/LICENSE`} rel="noopener">MIT licence</a></li></>}<li><Link to="/privacy">Privacy</Link></li></ul></nav>
    </div><div className="wrap cr-foot-base"><span>© {new Date().getFullYear()} Chartreuse · free and open source, MIT</span>{GH_LIVE && <span>Made a chart you like? A star helps: <a href={starUrl("footer")} rel="noopener" onClick={() => track("github.star_clicked", { where: "footer", placement: "footer" })}>github.com/n3n-labs/chartreuse</a></span>}<span>Colours: Iroshizuku inks · data: Our World in Data, USGS, World Bank and more</span></div></footer>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      {!location.pathname.startsWith("/embed/") && <Top />}
      {!location.pathname.startsWith("/embed/") && <SoundNudge />}
      <Suspense fallback={<main className="wrap page-h" aria-busy="true" />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/charts" element={<Browse />} />
        <Route path="/charts/:id" element={<ChartPage />} />
        <Route path="/qa" element={<><NoIndex /><QA /></>} />
        <Route path="/qa/:id" element={<><NoIndex /><QAChart /></>} />
        <Route path="/pricing" element={<Navigate to="/" replace />} />
        <Route path="/for/*" element={<Static />} />
        <Route path="/guides/*" element={<Static />} />
        <Route path="/compare" element={<Static />} />
        <Route path="/log/*" element={<Static />} />
        <Route path="/themes" element={<ThemesMoved />} />
        <Route path="/design" element={<><NoIndex /><Design /></>} />
        <Route path="/sounds" element={<><NoIndex /><Sounds /></>} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/m" element={<Watermark />} />
        <Route path="/studio/:id?" element={<Studio />} />
        <Route path="/embed/:id" element={<><NoIndex /><Embed /></>} />
        <Route path="*" element={<main className="wrap page-h"><NoIndex /><h1>Page not found</h1><p><Link to="/charts">See all charts</Link></p></main>} />
      </Routes>
      </Suspense>
      {!location.pathname.startsWith("/embed/") && <Foot />}
    </BrowserRouter>
  </StrictMode>,
);
