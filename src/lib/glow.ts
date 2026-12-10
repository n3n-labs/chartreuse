import type * as d3 from "d3";

// Glow kit for the thread-and-orb charts: lit 3D spheres with no outline, a bloom that makes a mark shine from inside,
// and a soft halo. Colours stay theme inks: a sphere's light and shade are mixed from its own ink in the browser.
export type Glow = {
  /** fill for a lit sphere of this ink: bright at the top left, the ink in the middle, shaded at the rim */
  sphere: (ink: string) => string;
  /** filter url: the mark plus a blurred copy of itself, so it shines */
  bloom: string;
  /** filter url: a wide soft blur, for halos behind spheres and threads */
  halo: string;
  /** filter url: a narrow blur, for a luminous underlay under thin threads */
  soft: string;
};

let gid = 0;
export function glowKit(defs: d3.Selection<SVGDefsElement, any, any, any>, size = 1): Glow {
  const id = `crg${++gid}`, cache = new Map<string, string>();
  const blur = (name: string, sd: number, merge: boolean) => {
    const f = defs.append("filter").attr("id", `${id}-${name}`).attr("x", "-300%").attr("y", "-300%").attr("width", "700%").attr("height", "700%");
    f.append("feGaussianBlur").attr("in", "SourceGraphic").attr("stdDeviation", sd).attr("result", "b");
    if (merge) { const m = f.append("feMerge"); m.append("feMergeNode").attr("in", "b"); m.append("feMergeNode").attr("in", "b"); m.append("feMergeNode").attr("in", "SourceGraphic"); }
    return `url(#${id}-${name})`;
  };
  const sphere = (ink: string) => {
    let u = cache.get(ink); if (u) return u;
    const gid2 = `${id}-s${cache.size}`, gr = defs.append("radialGradient").attr("id", gid2).attr("cx", "50%").attr("cy", "50%").attr("r", "55%").attr("fx", "34%").attr("fy", "28%");
    ([[0, `color-mix(in oklab, ${ink} 18%, white)`], [0.22, `color-mix(in oklab, ${ink} 62%, white)`], [0.62, ink], [1, `color-mix(in oklab, ${ink} 52%, black)`]] as const)
      .forEach(([o, c]) => gr.append("stop").attr("offset", o).style("stop-color", c));
    u = `url(#${gid2})`; cache.set(ink, u); return u;
  };
  return { sphere, bloom: blur("bloom", 2.2 * size, true), halo: blur("halo", 5 * size, false), soft: blur("soft", 1.6 * size, false) };
}
