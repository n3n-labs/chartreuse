import { useEffect, useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Scroll position across route changes, the same as a reload: a new page opens at its top (or its #hash), Back and Forward
// return to where you were, and a reload stays put. Filters that only change the query (?family=, ?q=) keep the place.
// Positions are kept per history entry (React Router's location.key) in sessionStorage, so they survive a reload. Each is
// the chart card at the top of the window ([data-id]) and its offset, not only a pixel count: on a reload the grid's cards
// draw lazily and change height, so pixels alone land on a different chart.
const KEY = "cr.scroll";
type Pos = { y: number; id?: string; off?: number };
const read = (): Record<string, Pos> => { try { return JSON.parse(sessionStorage.getItem(KEY) || "{}"); } catch { return {}; } };
const save = (k: string, y: Pos) => { try { const m = read(); m[k] = y; const ks = Object.keys(m); if (ks.length > 80) delete m[ks[0]]; sessionStorage.setItem(KEY, JSON.stringify(m)); } catch {} };

const here = (): Pos => { const y = scrollY; for (const el of document.querySelectorAll<HTMLElement>("[data-id]")) { const r = el.getBoundingClientRect(); if (r.bottom > 60) return { y, id: el.dataset.id, off: r.top }; } return { y }; };
/** Put the window back where it was, holding the saved card in place while the page above it loads and grows, for up to 2 s. */
function restore(p: Pos) {
  let n = 0, raf = 0;
  const go = () => { const el = p.id ? document.querySelector<HTMLElement>(`[data-id="${CSS.escape(p.id)}"]`) : null;
    const max = document.documentElement.scrollHeight - innerHeight, want = el ? scrollY + el.getBoundingClientRect().top - (p.off ?? 0) : p.y;
    if (Math.abs(scrollY - want) > 1) scrollTo(0, Math.min(want, Math.max(0, max)));
    if (++n < 120) raf = requestAnimationFrame(go); };
  go();
  const stop = () => { n = 1e9; cancelAnimationFrame(raf); }, keys = (e: KeyboardEvent) => { if (/Arrow|Page|Home|End| /.test(e.key)) stop(); };
  addEventListener("wheel", stop, { once: true, passive: true }); addEventListener("touchstart", stop, { once: true, passive: true }); addEventListener("keydown", keys);
  return () => { stop(); removeEventListener("wheel", stop); removeEventListener("touchstart", stop); removeEventListener("keydown", keys); };
}

export function useScrollKeeper() {
  const loc = useLocation(), nav = useNavigationType();
  useEffect(() => { if ("scrollRestoration" in history) history.scrollRestoration = "manual"; }, []);
  // remember this entry's position while it is shown: read on every scroll (never at navigation time, when the next
  // page may already have moved or clamped it), written to storage a moment later and on reload or leaving the site
  useEffect(() => {
    let y = here(), t = 0; const put = () => save(loc.key, y);
    const on = () => { y = here(); clearTimeout(t); t = window.setTimeout(put, 120); };
    addEventListener("scroll", on, { passive: true }); addEventListener("pagehide", put);
    return () => { clearTimeout(t); put(); removeEventListener("scroll", on); removeEventListener("pagehide", put); };
  }, [loc.key]);
  // on arrival: Back/Forward and reload go back to the saved place; a new page starts at the top or its #hash
  useLayoutEffect(() => {
    const raw = read()[loc.key] as Pos | number | undefined, saved = typeof raw === "number" ? { y: raw } : raw;
    if (nav === "POP") return saved != null ? restore(saved) : undefined;
    if (loc.hash) { const el = document.getElementById(decodeURIComponent(loc.hash.slice(1))); if (el) { el.scrollIntoView(); return; } }
    scrollTo(0, 0);
  }, [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps -- only a new path moves the page, not a filter in the query
}
