// The small source line under every chart (ChartFrame, mount(), `chartreuse render`): "Source: Our World in Data · title".
// It waits until the chart's own entry motion settles, then an ink dot blooms and the words write themselves in.
// Hover, tap or Enter opens the full citation (title, publisher, licence, date, link) in a card that grows out of the dot,
// below the line, so it never covers the chart and never moves the layout. Reduced motion: shown at once, no motion.
// Styles: .cr-cite* in chartreuse.css.
import type { ChartMeta } from "./types";
import { shortPublisher } from "./table";

export type Source = ChartMeta["source"];
/** A chart's source: the meta.source record, your own words ("Source: my survey"), or false for none. */
export type CiteSource = Source | string | false | null | undefined;

/** The one-line credit: "Our World in Data" and the dataset's title, or your words as they are. */
export function citeParts(src: CiteSource): { who: string; what: string; full: Source | null } | null {
  if (!src) return null;
  if (typeof src === "string") { const who = src.replace(/^\s*source:\s*/i, "").trim(); return who ? { who, what: "", full: null } : null; }
  return { who: shortPublisher(src.publisher), what: src.title, full: src };
}
/** Plain text for captions and alt text: "Source: Our World in Data, Life expectancy". */
export const citeText = (src: CiteSource) => { const p = citeParts(src); return p ? `Source: ${p.who}${p.what ? `, ${p.what}` : ""}` : ""; };

let n = 0;
/** Draws the citation into `host` (emptied first). Call play(viz) when the chart comes into view; it starts once viz stops changing. */
export function cite(host: HTMLElement, src: CiteSource) {
  host.innerHTML = ""; host.className = "cr-cite"; host.hidden = false;
  const p = citeParts(src);
  if (!p) { host.hidden = true; return { play: () => {}, destroy: () => {} }; }
  const mk = (tag: string, cls: string, text = "") => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
  const line = mk(p.full ? "button" : "span", "cr-cite-btn"), dot = mk("i", "cr-cite-dot"), txt = mk("span", "cr-cite-txt");
  dot.setAttribute("aria-hidden", "true");
  txt.append(mk("span", "cr-cite-k", "Source: "), mk("span", "cr-cite-who", p.who));
  if (p.what) txt.append(mk("span", "cr-cite-what", ` · ${p.what}`));
  line.append(dot, txt); host.append(line); host.dataset.state = "wait";
  const off: (() => void)[] = [];
  if (p.full) {
    const s = p.full, card = mk("div", "cr-cite-card"), id = `cr-cite-${++n}`;
    card.id = id; card.setAttribute("role", "note");
    const a = mk("a", "", "Open the source") as HTMLAnchorElement; a.href = s.url; a.target = "_blank"; a.rel = "noopener";
    card.append(mk("b", "", s.title), mk("span", "", s.publisher), mk("span", "", `${s.license} · retrieved ${s.retrieved}`), a);
    host.append(card);
    const b = line as HTMLButtonElement; b.type = "button"; b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-controls", id);
    b.setAttribute("aria-label", `Source: ${s.title}, ${s.publisher}. Show the full citation`);
    const set = (open: boolean) => { host.classList.toggle("open", open); b.setAttribute("aria-expanded", String(open)); };
    b.addEventListener("click", () => set(!host.classList.contains("open")));
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && host.classList.contains("open")) { set(false); b.focus(); } };
    const away = (e: PointerEvent) => { if (!host.contains(e.target as Node)) set(false); };
    host.addEventListener("keydown", key); document.addEventListener("pointerdown", away);
    host.addEventListener("focusout", (e) => { if (!host.contains(e.relatedTarget as Node)) set(false); }); // tabbing away closes it
    off.push(() => document.removeEventListener("pointerdown", away));
  }
  let mo: MutationObserver | null = null, t = 0, cap = 0;
  const show = () => { mo?.disconnect(); clearTimeout(t); clearTimeout(cap); host.dataset.state = "in"; };
  return {
    // wait for the chart's entry motion: no changes inside viz for 450 ms (at most 2.6 s, for charts that keep moving)
    play(viz?: HTMLElement) {
      if (host.dataset.state !== "wait") return;
      if (!viz || typeof MutationObserver === "undefined") return show();
      const quiet = () => { clearTimeout(t); t = window.setTimeout(show, 450); };
      mo = new MutationObserver(quiet); mo.observe(viz, { subtree: true, childList: true, attributes: true, characterData: true });
      quiet(); cap = window.setTimeout(show, 2600);
    },
    destroy() { mo?.disconnect(); clearTimeout(t); clearTimeout(cap); off.forEach((f) => f()); },
  };
}
