// Use a chart anywhere, with no framework: mount(el, render, { meta, data }) draws it with its controls, detail strip and
// Play scrubber, and returns a cleanup. This is what `npx chartreuse add` installs next to each chart.
//   import { mount } from "./chartreuse/lib/mount";
//   import render from "./chartreuse/charts/dumbbell/index";
//   import meta from "./chartreuse/charts/dumbbell/meta.json";
//   mount(document.querySelector("#chart")!, render, { meta, data: myRows });
// Styles: import "./chartreuse/chartreuse.css" once (tokens in Iroshizuku inks, dark and light).
import { makeCtx } from "./ctx";
import { sound } from "./sound";
import type { ChartMeta, ChartRender, Detail } from "./types";

// autoplay (used by `chartreuse render`): step through the chart's Play steps by themselves, once, every `every` ms, starting
// when `after` resolves (default: straight away); `onDone` runs after the last step. Charts without steps ignore it.
export type Autoplay = { after?: () => Promise<unknown>; every?: number; onDone?: () => void };
export type MountOptions = { meta: ChartMeta; data: unknown; title?: boolean; autoplay?: boolean | Autoplay };

export function mount(el: HTMLElement, render: ChartRender, { meta, data, title = true, autoplay }: MountOptions): () => void {
  el.innerHTML = ""; el.classList.add("cr-frame");
  const h = (tag: string, cls: string, text = "") => { const n = document.createElement(tag); n.className = cls; n.textContent = text; return n; };
  if (title) { const head = h("header", "cr-head"); head.append(h("h3", "cr-title", meta.title), h("p", "cr-sub", meta.howToRead)); el.append(head); }
  const viz = h("div", "cr-viz"), ctl = h("div", "cr-ctl"), detail = h("div", "cr-detail"), bar = h("div", "cr-bar");
  detail.setAttribute("aria-live", "polite");
  const setDetail = (d: Detail) => { detail.innerHTML = ""; if (!d) { detail.append(h("span", "cr-hint", "Select a mark to read its value")); return; }
    detail.append(h("b", "", d.label), h("span", "", d.value)); if (d.note) detail.append(h("em", "", d.note)); };
  setDetail(null);
  let timer = 0;
  const setPlay = (p: { steps: number; onStep: (i: number) => void; labels?: string[] } | null) => {
    bar.innerHTML = ""; clearInterval(timer); if (!p) return;
    let step = 0; const btn = h("button", "cr-chip", "▶ Play") as HTMLButtonElement, range = document.createElement("input"), out = h("output", "cr-step", p.labels?.[0] ?? "");
    btn.type = "button"; range.type = "range"; range.min = "0"; range.max = String(p.steps - 1); range.value = "0"; range.setAttribute("aria-label", "Step through the records");
    const go = (i: number) => { step = i; range.value = String(i); out.textContent = p.labels?.[i] ?? ""; p.onStep(i); sound.tick(); };
    const stop = () => { clearInterval(timer); timer = 0; btn.textContent = "▶ Play"; };
    btn.onclick = () => { if (timer) return stop(); if (step >= p.steps - 1) go(0); btn.textContent = "❚❚ Pause"; sound.chime();
      timer = window.setInterval(() => (step + 1 >= p.steps ? stop() : go(step + 1)), 700); };
    range.oninput = () => go(+range.value);
    bar.append(btn, range, out);
    if (autoplay) { const a: Autoplay = autoplay === true ? {} : autoplay;
      el.dataset.steps = String(p.steps);
      Promise.resolve(a.after?.()).then(() => { go(0); timer = window.setInterval(() => { if (step + 1 >= p.steps) { stop(); a.onDone?.(); } else go(step + 1); }, a.every ?? 700); }); }
  };
  el.append(viz, ctl, detail, bar);
  let cleanup: void | (() => void);
  try { cleanup = render(makeCtx(viz, ctl, meta, data, { setDetail, setPlay })); }
  catch (e) { viz.append(h("p", "cr-err", `This chart couldn't draw: ${(e as Error).message}`)); }
  return () => { clearInterval(timer); if (typeof cleanup === "function") cleanup(); el.innerHTML = ""; };
}
