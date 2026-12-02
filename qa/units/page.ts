// The units audit page (served by Vite): mounts one chart with its example data or a transformed copy, then measures what
// it drew. Driven by qa/units/run.mjs through window.__audit(id, variant).
import "../../src/theme.css";
import { mount } from "../../src/lib/mount";
import { byId, loadChart } from "../../src/lib/registry";
import { VARIANTS, transform } from "./transform";

// canvas text: record what charts write on canvases and where
const canvasText: { text: string; x: number; y: number; w: number; cv: HTMLCanvasElement }[] = [];
for (const k of ["fillText", "strokeText"] as const) {
  const orig = CanvasRenderingContext2D.prototype[k];
  CanvasRenderingContext2D.prototype[k] = function (this: CanvasRenderingContext2D, text: string, x: number, y: number, ...rest: any[]) {
    try { const m = this.getTransform(), dpr = this.canvas.width / (this.canvas.getBoundingClientRect().width || this.canvas.width);
      const w = this.measureText(String(text)).width; const a = this.textAlign;
      const x0 = a === "center" ? x - w / 2 : a === "right" || a === "end" ? x - w : x;
      canvasText.push({ text: String(text), x: (m.a * x0 + m.e) / dpr, y: (m.d * y + m.f) / dpr, w: (m.a * w) / dpr, cv: this.canvas }); } catch { /* ignore */ }
    return (orig as any).call(this, text, x, y, ...rest);
  } as any;
}

const errors: string[] = [];
addEventListener("error", (e) => errors.push(String(e.message)));
addEventListener("unhandledrejection", (e) => errors.push(String((e as PromiseRejectionEvent).reason)));
const origErr = console.error; console.error = (...a: unknown[]) => { errors.push(a.map(String).join(" ").slice(0, 300)); origErr(...a); };

const SHAPES = "rect,circle,ellipse,path,line,polyline,polygon,text,image,use";
function hidden(el: Element): boolean {
  for (let n: Element | null = el; n && n.tagName.toLowerCase() !== "svg"; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return true;
    if (n.getAttribute("clip-path") || n.getAttribute("mask")) return true;
    if (/^(defs|clippath|mask|pattern|marker|symbol|lineargradient|radialgradient|filter)$/i.test(n.tagName)) return true;
  }
  return false;
}

let cleanup: (() => void) | null = null;
(window as any).__audit = async (id: string, variantId: string) => {
  errors.length = 0; canvasText.length = 0; if (cleanup) { cleanup(); cleanup = null; }
  const meta = byId.get(id); if (!meta) return { error: `no chart ${id}` };
  const loaded = await loadChart(id); if (!loaded) return { error: `no render for ${id}` };
  const v = VARIANTS.find((x) => x.id === variantId);
  const { meta: m, data } = v ? transform(meta, loaded.data, v) : { meta, data: loaded.data };
  const el = document.getElementById("chart")!;
  cleanup = mount(el, loaded.render, { meta: m, data, title: false, source: false });
  await new Promise((r) => setTimeout(r, 450));
  await new Promise((r) => requestAnimationFrame(() => r(0)));
  const viz = el.querySelector(".cr-viz") as HTMLElement;
  const err = el.querySelector(".cr-err")?.textContent || "";
  // text
  const svgTexts = [...viz.querySelectorAll("svg text")].filter((t) => !hidden(t)).map((t) => t.textContent || "");
  const htmlText = [...viz.querySelectorAll("*")].filter((n) => !(n instanceof SVGElement) && n.children.length === 0 && (n as HTMLElement).offsetParent !== null).map((n) => n.textContent || "");
  const texts = [...svgTexts, ...htmlText, ...canvasText.map((c) => c.text), el.querySelector(".cr-detail")?.textContent || "", el.querySelector(".cr-ctl")?.textContent || "", el.querySelector(".cr-bar output")?.textContent || ""].map((s) => s.trim()).filter(Boolean);
  // overflow: marks outside their svg's box (or canvas text outside its canvas)
  const over: string[] = [];
  for (const svg of viz.querySelectorAll("svg")) {
    if (svg.closest("defs") || svg.parentElement?.closest("svg")) continue;
    const b = svg.getBoundingClientRect(); if (!b.width || !b.height) continue;
    const tol = Math.max(4, b.width * 0.01);
    for (const n of svg.querySelectorAll(SHAPES)) { if (hidden(n)) continue;
      const r = n.getBoundingClientRect(); if (!r.width && !r.height) continue;
      if (r.width > b.width * 3 || r.height > b.height * 3) { over.push(`${n.tagName} huge ${Math.round(r.width)}x${Math.round(r.height)}`); continue; }
      const dx = Math.max(b.left - r.left, r.right - b.right), dy = Math.max(b.top - r.top, r.bottom - b.bottom);
      if (dx > tol || dy > tol) over.push(`${n.tagName}${n.getAttribute("class") ? "." + n.getAttribute("class") : ""} ${n.tagName === "text" ? JSON.stringify((n.textContent || "").slice(0, 20)) : ""} out by ${Math.round(Math.max(dx, dy))}px`); }
  }
  for (const c of canvasText) { const W = c.cv.getBoundingClientRect().width, H = c.cv.getBoundingClientRect().height;
    if (c.x < -4 || c.x + c.w > W + 4 || c.y < -4 || c.y > H + 8) over.push(`canvas text ${JSON.stringify(c.text.slice(0, 20))} at ${Math.round(c.x)},${Math.round(c.y)}`); }
  // axes: tick labels per axis group
  const axes = [...viz.querySelectorAll("g")].filter((g) => g.querySelector(":scope > g.tick")).map((g) => [...g.querySelectorAll("text")].map((t) => t.textContent || ""));
  const percentFields = m.fields.filter((f) => f.type === "number" && f.format === "percent").map((f) => f.name);
  const canvases = viz.querySelectorAll("canvas").length, svgs = viz.querySelectorAll("svg").length;
  const exampleUnits = [...new Set(meta.fields.filter((f) => f.type === "number" && !f.fixed && !f.percentOnly).map((f) => f.unit || ""))].filter(Boolean);
  const metaText = [meta.title, meta.subtitle, meta.howToRead, meta.note || "", meta.eyebrow || "", meta.name, ...meta.fields.map((f) => f.description)].join(" \n ");
  return { exampleUnits, metaText, id, variant: variantId, errors: [...errors, ...(err ? [err] : [])], texts, over, axes, percentFields, canvases, svgs };
};
(window as any).__ready = true;
