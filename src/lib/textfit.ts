// Readable text on phones, with no change to any chart. On a narrow screen (≤ 640 px, which includes portrait video
// renders) a chart's 600-unit viewBox is drawn at about 310 px, so an 11-unit label would shrink to about 6 px. This
// watches a chart's drawing and counter-scales SVG text so it never renders below MIN CSS px: font-size becomes
// max(own size, MIN ÷ the text's on-screen scale). It always starts from the chart's own size (kept in data-cr-fs), so
// passes never compound, and it puts the chart's own inline size back on wider screens. Canvas text is left alone.
const MIN = 11, NARROW = "(max-width: 640px)";

function pass(el: HTMLElement) {
  const narrow = typeof matchMedia !== "undefined" && matchMedia(NARROW).matches;
  for (const t of el.querySelectorAll<SVGTextElement>("svg text")) {
    const d = t.dataset;
    // the chart set a new size since our last pass: that is its own size now
    if (d.crFs != null && t.style.fontSize !== d.crSet) { delete d.crFs; delete d.crOwn; }
    if (!narrow) { if (d.crFs != null) { t.style.fontSize = d.crOwn || ""; delete d.crFs; delete d.crOwn; delete d.crSet; } continue; }
    const m = t.getScreenCTM(); if (!m) continue;
    const k = Math.hypot(m.a, m.b); if (!(k > 0)) continue;
    if (d.crFs == null) { d.crOwn = t.style.fontSize; d.crFs = String(parseFloat(getComputedStyle(t).fontSize) || MIN); }
    const own = +d.crFs, want = own * k < MIN ? MIN / k : own, v = `${+want.toFixed(2)}px`;
    if (t.style.fontSize !== v) t.style.fontSize = v;
    d.crSet = t.style.fontSize;
  }
}

export function fitText(el: HTMLElement) {
  if (typeof MutationObserver === "undefined" || typeof requestAnimationFrame === "undefined") return;
  let queued = false;
  const later = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; if (!el.isConnected) { mo.disconnect(); ro?.disconnect(); return; } pass(el); }); };
  const mo = new MutationObserver(later); mo.observe(el, { childList: true, subtree: true, characterData: true });
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(later) : null; ro?.observe(el);
  later(); setTimeout(later, 0);
}
