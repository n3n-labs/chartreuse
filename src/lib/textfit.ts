// Readable text on phones, with no change to any chart. On a narrow screen (≤ 640 px, which includes portrait video
// renders) a chart's 600-unit viewBox is drawn at about 310 px, so an 11-unit label would shrink to about 6 px. This
// watches a chart's drawing and counter-scales SVG text so it never renders below MIN CSS px: font-size becomes
// max(own size, MIN ÷ the text's on-screen scale). It always starts from the chart's own size (kept in data-cr-tf), so
// passes never compound, and it puts the chart's own inline size back on wider screens. Canvas text is left alone.
// Its attributes are its own (data-cr-tf*): a look's text pass (src/lib/look.ts) keeps data-cr-fs*, and sharing that name
// made each pass take the other's size as the original, so sizes compounded (the Studio's title-size bug, 2026-12-03).
// A frame with a look (data-look: the Studio, a render with --look) is drawn at its output size, so it is left to the look.
// GROW: a label never grows past 3× its own size. TINY: text drawn this small is mid-entry (marks that grow from scale
// 0.01: archipelago's islands, us-hex-map's tiles); measuring it then made 1,800 px glyphs that covered the chart, and
// nothing re-measured once the marks landed. Such text is skipped and checked again shortly after.
const MIN = 11, NARROW = "(max-width: 640px)", GROW = 3, TINY = 0.15;

/** One pass; true when some text was mid-entry and needs another look. */
function pass(el: HTMLElement): boolean {
  // narrow: a narrow screen, or a narrow card on a wide one (home grids, side-by-side cards; Neha, 11 Dec: "text is not
  // showing up at all" in archipelago at ~370 px wide on a laptop)
  const phone = typeof matchMedia !== "undefined" && matchMedia(NARROW).matches, cw = el.getBoundingClientRect().width;
  const narrow = phone || (cw > 0 && cw <= 560);
  // a narrow card on a wide screen: a gentler floor (9.5 px, at most 1.6×), since these layouts weren't made for phone-sized
  // text and a full 11 px made labels collide (latitude strip's caption, radial tree, world tile grid; 11 Dec sweep)
  const min = phone ? MIN : 9.5, grow = phone ? GROW : 1.6;
  if (el.closest("[data-look]")) return false;
  if (typeof window !== "undefined" && (window as any).__crNoFit) return false; // QA: compare with and without
  let again = false;
  for (const t of el.querySelectorAll<SVGTextElement>("svg text")) {
    const d = t.dataset as DOMStringMap & { crTf?: string; crTfOwn?: string; crTfSet?: string };
    // the chart set a new size since our last pass: that is its own size now
    if (d.crTf != null && t.style.fontSize !== d.crTfSet) { delete d.crTf; delete d.crTfOwn; }
    if (!narrow) { if (d.crTf != null) { t.style.fontSize = d.crTfOwn || ""; delete d.crTf; delete d.crTfOwn; delete d.crTfSet; } continue; }
    const m = t.getScreenCTM(); if (!m) continue;
    const k = Math.hypot(m.a, m.b); if (!(k > 0)) continue;
    if (k < TINY) { again = true; continue; }
    if (d.crTf == null) { d.crTfOwn = t.style.fontSize; d.crTf = String(parseFloat(getComputedStyle(t).fontSize) || MIN); }
    const own = +d.crTf, want = own * k < min ? Math.min(min / k, own * grow) : own, v = `${+want.toFixed(2)}px`;
    if (t.style.fontSize !== v) t.style.fontSize = v;
    d.crTfSet = t.style.fontSize;
  }
  return again;
}

export function fitText(el: HTMLElement) {
  if (typeof MutationObserver === "undefined" || typeof requestAnimationFrame === "undefined") return;
  let stopped = false, retries = 0, timer = 0, frame = 0;
  function stop() {
    stopped = true;
    mo.disconnect();
    ro?.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  }
  function later() {
    if (stopped || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!el.isConnected) return stop();
      clearTimeout(timer);
      // Keep only one retry while entry motion is changing the text.
      if (pass(el) && retries++ < 20) timer = window.setTimeout(later, 250);
      else retries = 0;
    });
  }
  // A label's words changing (a counting number, a bar race's values every frame) never changes its size here: the size
  // follows the text's on-screen scale, not its content. Passing on those made every animation frame measure every label
  // of the chart (getScreenCTM, getComputedStyle: forced layouts), which stalled the home page's bar race (Neha, 15 Dec).
  const wordsOnly = (m: MutationRecord) => m.type === "characterData" || (m.type === "childList" && m.target instanceof Element && m.target.closest("text") != null
    && [...m.addedNodes, ...m.removedNodes].every((n) => n.nodeType === 3));
  const mo = new MutationObserver((list) => { if (!list.every(wordsOnly)) later(); }); mo.observe(el, { childList: true, subtree: true, characterData: true });
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(later) : null; ro?.observe(el);
  later();
  return stop;
}
