import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes } from "react-router-dom";
import "./theme.css";
import { Home } from "./pages/Home";
import { Browse } from "./pages/Browse";
import { ChartPage } from "./pages/ChartPage";
import { QA } from "./pages/QA";
import { Pricing } from "./pages/Pricing";
import { Static } from "./pages/Static";
import { Design } from "./pages/Design";
import { Privacy, Watermark } from "./pages/Privacy";
import { useTrackChange } from "./lib/track"; // analytics: no-op without VITE_POSTHOG_KEY (docs/metrics.md)
import { useLook } from "./lib/themeswitch";
import { Studio } from "./pages/Studio";
import { Embed } from "./pages/Embed";
import "./lib/themeswitch"; // applies the remembered theme, tone, paper and pattern
import { sound, onSound } from "./lib/sound";
import { CHARTS } from "./lib/registry";
import { useScrollKeeper } from "./lib/scroll"; // scroll position on route changes, Back/Forward and reload
import { PRO_ON_SALE } from "./lib/offer";

// /themes moved into the Studio (Style › Theme): old links land there
function ThemesMoved() { try { localStorage.setItem("cr.studio.tab", "theme"); } catch {} return <Navigate to="/studio" replace />; }

function Top() {
  useScrollKeeper();
  const [on, setOn] = useState(sound.on), [menu, setMenu] = useState(false); // menu: the nav on phones
  useEffect(() => onSound(setOn) as unknown as () => void, []);
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem("cr.theme") || ""; } catch { return ""; } });
  useEffect(() => { if (theme) document.documentElement.dataset.theme = theme; else delete document.documentElement.dataset.theme; try { localStorage.setItem("cr.theme", theme); } catch {} }, [theme]);
  const dark = theme ? theme === "dark" : !matchMedia("(prefers-color-scheme: light)").matches;
  const [look] = useLook(); useTrackChange("theme.changed", { theme: look.preset, tone: look.tone, paper: look.paper || "own", pattern: look.pattern, mode: theme || "system" });
  useTrackChange("sound.toggled", { on });
  return (
    <div className={`cr-top${menu ? " open" : ""}`}><div className="wrap">
      <Link to="/" className="cr-logo"><i aria-hidden="true" />Chartreuse</Link>
      <nav className="cr-nav cr-fold-nav" id="cr-nav" onClick={(e) => { if ((e.target as Element).closest("a")) setMenu(false); }}><NavLink to="/" end>Search</NavLink><NavLink to="/charts">All {CHARTS.length}</NavLink><NavLink to="/studio">Studio</NavLink><NavLink to="/pricing">{PRO_ON_SALE ? "Pricing" : "Pro"}</NavLink><a href="/llms.txt">For agents</a></nav>
      <span className="cr-spacer" />
      <button type="button" className="cr-chip" aria-pressed={on} onClick={() => { sound.on = !on; if (!on) sound.chime(); }} aria-label="Sound">♪<span className="cr-long">{on ? " Sound on" : " Sound off"}</span></button>
      <button type="button" className="cr-chip" onClick={() => { setTheme(dark ? "light" : "dark"); sound.tick(); }} aria-label={dark ? "Switch to light" : "Switch to dark"}>{dark ? "☀" : "☾"}<span className="cr-long">{dark ? " Light" : " Dark"}</span></button>
      <button type="button" className="cr-chip cr-menu" aria-expanded={menu} aria-controls="cr-nav" onClick={() => setMenu(!menu)}>{menu ? "Close" : "Menu"}</button>
    </div></div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      {!location.pathname.startsWith("/embed/") && <Top />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/charts" element={<Browse />} />
        <Route path="/charts/:id" element={<ChartPage />} />
        <Route path="/qa" element={<QA />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/for/*" element={<Static />} />
        <Route path="/guides/*" element={<Static />} />
        <Route path="/compare" element={<Static />} />
        <Route path="/themes" element={<ThemesMoved />} />
        <Route path="/design" element={<Design />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/m" element={<Watermark />} />
        <Route path="/studio/:id?" element={<Studio />} />
        <Route path="/embed/:id" element={<Embed />} />
      </Routes>
      {!location.pathname.startsWith("/embed/") && <footer className="foot wrap">Chartreuse · charts with motion and sound, for people and agents · colours: Iroshizuku inks · every example uses real public data with its source · <a href="/guides/animated-charts-for-video/">Animated charts for video</a> · <a href="/compare/">Compare</a> · <a href="/llms.txt">llms.txt</a> · <a href="/catalog.json">catalog.json</a> · <a href="/privacy">Privacy</a></footer>}
    </BrowserRouter>
  </StrictMode>,
);
