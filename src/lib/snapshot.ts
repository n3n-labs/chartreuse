// Save a chart's drawing as a PNG, in the colours on screen: an SVG is cloned with its computed styles written in (so CSS
// variables, classes and the shared pattern fills survive outside the page), then drawn onto a canvas at 2x; a canvas chart
// is copied as it is. Fonts fall back to the system's when a web font is not installed.
const PROPS = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray", "stroke-linecap", "stroke-linejoin", "opacity",
  "font-family", "font-size", "font-weight", "font-style", "letter-spacing", "text-anchor", "dominant-baseline", "paint-order", "visibility", "display", "mix-blend-mode"];

function inline(src: Element, dst: Element) {
  const cs = getComputedStyle(src), s = (dst as SVGElement).style;
  if (s) PROPS.forEach((p) => { const v = cs.getPropertyValue(p); if (v) s.setProperty(p, v); });
  const a = src.children, b = dst.children; for (let i = 0; i < a.length && i < b.length; i++) inline(a[i], b[i]);
}

function svgUrl(svg: SVGSVGElement, w: number, h: number): string {
  const copy = svg.cloneNode(true) as SVGSVGElement; inline(svg, copy);
  // paint servers the chart points at (cr-hatch-N and the like) live in a shared <defs> elsewhere on the page: bring them along
  const ids = new Set<string>(), defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
  (copy.outerHTML.match(/url\(&quot;#([\w-]+)&quot;\)|url\(#([\w-]+)\)|url\("#([\w-]+)"\)/g) ?? []).forEach((m) => { const id = m.match(/#([\w-]+)/)?.[1]; if (id) ids.add(id); });
  ids.forEach((id) => { if (copy.querySelector(`#${CSS.escape(id)}`)) return; const n = document.getElementById(id); if (!n) return; const c = n.cloneNode(true) as Element; inline(n, c); defs.append(c); });
  if (defs.childNodes.length) copy.prepend(defs);
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg"); copy.setAttribute("width", String(w)); copy.setAttribute("height", String(h));
  copy.style.color = getComputedStyle(svg).color;
  return URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }));
}

/** Download the drawing inside `viz` as `<name>.png` on the card's own background. Resolves false when there is nothing to save. */
export async function savePng(viz: HTMLElement, name: string): Promise<boolean> {
  const svg = viz.querySelector<SVGSVGElement>(":scope > svg, svg"), cv = viz.querySelector("canvas"), bg = getComputedStyle(viz.closest(".cr-card, .cr-frame") ?? viz).backgroundColor;
  const box = (svg ?? cv)?.getBoundingClientRect(); if (!box || !box.width) return false;
  const k = 2, pad = 16 * k, out = document.createElement("canvas"); out.width = Math.round(box.width * k) + 2 * pad; out.height = Math.round(box.height * k) + 2 * pad; // a margin, as on the card
  const g = out.getContext("2d")!; g.fillStyle = bg || "#fff"; g.fillRect(0, 0, out.width, out.height);
  if (svg) {
    const url = svgUrl(svg, box.width, box.height);
    try { const img = new Image(); img.src = url; await img.decode(); g.drawImage(img, pad, pad, box.width * k, box.height * k); } finally { URL.revokeObjectURL(url); }
  } else if (cv) g.drawImage(cv, pad, pad, box.width * k, box.height * k);
  const blob = await new Promise<Blob | null>((r) => out.toBlob(r, "image/png")); if (!blob) return false;
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${name}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}
