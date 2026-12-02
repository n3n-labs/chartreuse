// The one rule (docs/mobile.md) that turns a chart's measurements (qa/mobile-audit.mjs) into its mobile label.
export const RULE = { maxScroll: 0.10, minText: 11, minExportText: 28, minTargetsOk: 0.8, maxHeight: 1.0 };

// returns { ok, fails: [codes], reason } — reason is the first failure in plain words, for meta.json's mobile.note
export function verdict(rec) {
  const p = rec.phone || {}, x = rec.export || {}, fails = [], why = [];
  if (p.error) return { ok: false, fails: ["error"], reason: `Phone check failed: ${p.error}` };
  if (p.overflowPct > RULE.maxScroll) { fails.push("scroll"); why.push(`Scrolls sideways on a phone (${Math.round(p.overflowPct * 100)}% of its width is off-screen)`); }
  if (p.minTextPx != null && p.minTextPx < RULE.minText) { fails.push("text"); why.push(`Smallest labels are ${p.minTextPx} px on a 390 px phone`); }
  if (p.overlaps > 0) { fails.push("overlap"); why.push(`${p.overlaps} label${p.overlaps > 1 ? "s" : ""} overlap on a phone`); }
  if (p.clipped > 0) { fails.push("clipped"); why.push(`${p.clipped} label${p.clipped > 1 ? "s are" : " is"} cut off at the drawing's edge`); }
  if (p.targets > 0 && p.targetsOk < RULE.minTargetsOk && !p.scrub) { fails.push("tap"); why.push(`Marks are too small to tap (median ${p.medianTargetPx} px)`); }
  if (p.heightRatio > RULE.maxHeight) { fails.push("height"); why.push(`Taller than a phone screen (${p.vizH} px)`); }
  if (x.error) { fails.push("export"); why.push("The 9:16 export failed"); }
  else if (x.minTextDevicePx != null && x.minTextDevicePx < RULE.minExportText) { fails.push("export-text"); why.push(`Smallest text in the 9:16 export is ${Math.round(x.minTextDevicePx)} px at 1080 wide`); }
  if (x.overlaps > 0 && !x.error) { fails.push("export-overlap"); why.push("Labels overlap in the 9:16 export"); }
  if (x.clipped > 0 && !x.error) { fails.push("export-clipped"); why.push("Labels are cut off in the 9:16 export"); }
  return { ok: fails.length === 0, fails, reason: fails.length ? why[0] : "Reads on a 390 px phone and in a 9:16 video" };
}
