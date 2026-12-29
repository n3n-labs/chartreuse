// Use a chart anywhere, with no framework: mount(el, render, { meta, data }) draws it with its controls, detail strip and
// Play scrubber, and returns a cleanup. This is what `npx chartreuse@0.1.6 add` installs next to each chart.
//   import { mount } from "./chartreuse/lib/mount";
//   import render from "./chartreuse/charts/dumbbell/index";
//   import meta from "./chartreuse/charts/dumbbell/meta.json";
//   mount(document.querySelector("#chart")!, render, { meta, data: myRows });
// Styles: import "./chartreuse/chartreuse.css" once (tokens in Iroshizuku inks, dark and light).
// Your own data? Credit it: mount(el, render, { meta, data: myRows, source: "Source: my survey" }) (or source: false).
// The example's source (meta.source) is shown by default; its licence (CC BY and others) asks for that credit.
import { makeCtx, fmt } from "./ctx";
import { cite, citeText, type CiteSource } from "./cite";
import { toTables, tableHtml } from "./table";
import { sound } from "./sound";
import { cardSoundControl } from "./soundgate";
import type { ChartMeta, ChartRender, Detail } from "./types";
import type { Addon } from "./addons";
import { reserveRing, addonsOf } from "./addons";
import { hintsFor } from "./example"; // the example's words never land on your data (src/lib/example.ts)
import { applyLook, resolveLook, type Look, type ApplyOpts, type Feel, type Physics, type PhysicsValues } from "./look"; // a Studio look: type, frame and motion (src/lib/look.ts)

// autoplay (used by `chartreuse render`): step through the chart's Play steps by themselves, once, every `every` ms, starting
// when `after` resolves (default: straight away); `onDone` runs after the last step. Charts without steps ignore it.
export type Autoplay = { after?: () => Promise<unknown>; every?: number; onDone?: () => void };
// height: the height the drawing may fill (a number, or a function called once the title is in place), passed to the chart as ctx.height
// physics: physics settings over the look's (physics charts, meta.physics); onPhysics: told the chart's own starting values
// meta: a chart's meta.json as imported. A JSON import types "family": "time" as a string, not the FamilyId union, so mount
// takes that looser shape too: a fresh `tsc` (Vite's vanilla-ts template) then passes without a cast.
type Loose<T> = T extends string ? string : T extends (infer U)[] ? Loose<U>[] : T extends (...a: never[]) => unknown ? T : T extends object ? { [K in keyof T]: Loose<T[K]> } : T;
export type MetaJson = Loose<ChartMeta>;
export type MountOptions = { meta: ChartMeta | MetaJson; data: unknown; title?: boolean; autoplay?: boolean | Autoplay; source?: CiteSource; look?: Look | object; lookOpts?: ApplyOpts; height?: number | (() => number);
  physics?: Partial<Physics>; onPhysics?: (own: PhysicsValues) => void; feel?: Partial<Feel>;
  addons?: Addon[] | null; hints?: Record<string, unknown> }; // hints: your words for the chart (meta.hints keys), over the example's; look: a look.json (docs/look-format.md); feel: over the look's; addons: callouts and title underlines over the look's and meta.annotations's (src/lib/addons.ts)

export function mount(el: HTMLElement, render: ChartRender, opts: MountOptions): () => void {
  const given = opts.meta as ChartMeta;
  const { data, title = true, autoplay, source = given.source, look, lookOpts, height, physics, onPhysics, feel, addons, hints: own } = opts;
  // your data never draws with the example's words: an installed meta.json carries a stamp of its example (src/lib/example.ts)
  const h0 = hintsFor(given, data, own), meta: ChartMeta = h0.hints === given.hints ? given : { ...given, hints: h0.hints };
  if (h0.words && title && typeof console !== "undefined") console.warn(`chartreuse: ${given.id} is drawing your data under the example's title or how-to-read line ("${given.title}"). Set meta.title and meta.howToRead to your own words.`);
  if (h0.dropped.length && typeof console !== "undefined") console.warn(`chartreuse: ${given.id} is drawing your data, so the example's words are left out (meta.hints: ${h0.dropped.join(", ")}). Pass your own: mount(el, render, { meta, data, hints: { ${h0.dropped[0]}: "…" } }).`);
  el.innerHTML = ""; el.classList.add("cr-frame");
  if (meta.soundSet) document.documentElement.dataset.soundDefault = meta.soundSet; else delete document.documentElement.dataset.soundDefault; // the chart's own sound set, unless the page or theme picks one
  const h = (tag: string, cls: string, text = "") => { const n = document.createElement(tag); n.className = cls; n.textContent = text; return n; };
  if (title) { const head = h("header", "cr-head"); head.append(h("h3", "cr-title", meta.title)); if (meta.howToRead) head.append(h("p", "cr-sub", meta.howToRead)); el.append(head); }
  const viz = h("div", "cr-viz"), ctl = h("div", "cr-ctl"), detail = h("div", "cr-detail"), bar = h("div", "cr-bar"), credit = h("div", "cr-cite"), cr = cite(credit, source);
  // Table: the chart's data as an accessible table in place of the drawing (built the first time it is asked for)
  const table = h("div", "cr-table"), tbtn = h("button", "cr-chip", "Table") as HTMLButtonElement;
  table.hidden = true; table.tabIndex = 0; table.setAttribute("role", "region"); table.setAttribute("aria-label", `Data table: ${meta.title}`);
  tbtn.type = "button"; tbtn.setAttribute("aria-pressed", "false");
  tbtn.onclick = () => { const on = table.hidden; if (on && !table.innerHTML) table.innerHTML = tableHtml(toTables(data, meta), [meta.title, citeText(source)].filter(Boolean).join(". "), fmt);
    table.hidden = !on; viz.hidden = on; tbtn.setAttribute("aria-pressed", String(on)); sound.chime(); };
  detail.setAttribute("aria-live", "polite");
  const setDetail = (d: Detail) => { detail.innerHTML = ""; if (!d) { detail.append(h("span", "cr-hint", "Select a mark to read its value")); return; }
    detail.append(h("b", "", d.label), h("span", "", d.value)); if (d.note) detail.append(h("em", "", d.note)); };
  setDetail(null);
  let timer = 0;
  const setPlay = (p: { steps: number; onStep: (i: number) => void; labels?: string[] } | null) => {
    bar.innerHTML = ""; clearInterval(timer); bar.append(tbtn, mute.el); if (!p) return;
    let step = 0; const btn = h("button", "cr-chip", "▶ Play") as HTMLButtonElement, range = document.createElement("input"), out = h("output", "cr-step", p.labels?.[0] ?? "");
    btn.type = "button"; range.type = "range"; range.min = "0"; range.max = String(p.steps - 1); range.value = "0"; range.setAttribute("aria-label", "Step through the records");
    const go = (i: number) => { step = i; range.value = String(i); out.textContent = p.labels?.[i] ?? ""; p.onStep(i); sound.tick(); };
    const stop = () => { clearInterval(timer); timer = 0; btn.textContent = "▶ Play"; };
    btn.onclick = () => { if (timer) return stop(); if (step >= p.steps - 1) go(0); btn.textContent = "❚❚ Pause"; sound.chime();
      timer = window.setInterval(() => (step + 1 >= p.steps ? stop() : go(step + 1)), 700); };
    range.oninput = () => go(+range.value);
    bar.prepend(btn, range, out);
    if (autoplay) { const a: Autoplay = autoplay === true ? {} : autoplay;
      el.dataset.steps = String(p.steps);
      Promise.resolve(a.after?.()).then(() => { if (disposed) return; go(0); timer = window.setInterval(() => { if (step + 1 >= p.steps) { stop(); a.onDone?.(); } else go(step + 1); }, a.every ?? 700); }); }
  };
  bar.append(tbtn);
  const mute = cardSoundControl(meta.id, meta.name, sound); mute.el.style.marginLeft = "auto"; // this chart's mute (src/lib/soundgate.ts); move it anywhere
  bar.append(mute.el);
  el.append(viz, table, credit, ctl, detail, bar);
  let disposed = false;
  let cleanup: void | (() => void), stopFeel = () => {}; const lk = look ? applyLook(el, look, lookOpts) : null;
  try { const ctx = makeCtx(viz, ctl, meta, data, { setDetail, setPlay, height: typeof height === "function" ? height() : height,
    physics: { ...(look ? resolveLook(look).physics : {}), ...(physics ?? {}) }, onPhysics, feel: { ...(look ? resolveLook(look).feel : {}), ...(feel ?? {}) },
    addons: addons ?? (look ? resolveLook(look).addons : null) });
    stopFeel = (ctx as unknown as { _stop: () => void })._stop; ctx.onEnter(() => cr.play(viz)); cleanup = render(ctx);
    reserveRing(viz, addons ?? (look ? resolveLook(look).addons : null) ?? addonsOf(meta.annotations)); } // a ring callout's caption line, before the frame is measured
  catch (e) { viz.append(h("p", "cr-err", `This chart couldn't draw: ${(e as Error).message}`)); cr.play(); }
  lk?.scan();
  return () => { disposed = true; lk?.stop(); stopFeel(); mute.stop(); clearInterval(timer); cr.destroy(); if (typeof cleanup === "function") cleanup(); el.innerHTML = ""; };
}
